import { esActiva, hash, rng, temperaturaBase, type PilaResumen } from "@/lib/planta";

// =====================================================================
// Simulación del sistema en operación (prototipo).
// Cada bastón duerme la mayor parte del tiempo y se despierta cada
// INTERVALO_H horas para medir y transmitir por LoRa al nodo maestro.
// Los valores dependen del tiempo real de forma continua: no hay saltos
// entre una lectura y la siguiente.
// =====================================================================

/** Cada cuántas horas mide un bastón por su cuenta. */
export const INTERVALO_H = 2;
/** Cada cuántos segundos abre el bastón su radio para escuchar si lo llaman (wake-on-radio). */
export const VENTANA_ESCUCHA_S = 10;

export interface LecturaBaston {
  fecha: Date;
  /** "auto" = lectura programada; "manual" = pedida desde esta vista. */
  origen: "auto" | "manual";
  superficie: number;
  medio: number;
  fondo: number;
  humedad: number;
  ph: number;
  bateriaV: number;
  bateriaPct: number;
  panelV: number;
  panelmA: number;
  rssi: number;
  snr: number;
}

/** Profundidad de cada sensor desde la superficie de la pila (m). */
export const SENSORES_BASTON = [
  { k: "superficie", ref: "TS1", nombre: "Temperatura superficie", prof: 0.3, tipo: "DS18B20" },
  { k: "humedad", ref: "HS1", nombre: "Humedad", prof: 0.5, tipo: "Capacitivo v2.0" },
  { k: "ph", ref: "PH1", nombre: "pH", prof: 0.6, tipo: "Sonda pH + PH-4502C" },
  { k: "medio", ref: "TS2", nombre: "Temperatura medio", prof: 0.8, tipo: "DS18B20" },
  { k: "fondo", ref: "TS3", nombre: "Temperatura fondo", prof: 1.3, tipo: "DS18B20" },
] as const;

const HORA_MS = 3_600_000;

/** Variación lenta y suave en [-1, 1]: suma de senos con fases fijas por pila. */
function deriva(seed: number, tHoras: number) {
  const r = rng(seed);
  const ondas = [
    { periodo: 7.3, peso: 0.5 },
    { periodo: 19.1, peso: 0.3 },
    { periodo: 53.0, peso: 0.2 },
  ];
  return ondas.reduce((s, o) => s + o.peso * Math.sin((tHoras / o.periodo) * 2 * Math.PI + r() * 6.28), 0);
}

function horaDelDia(f: Date) {
  return f.getHours() + f.getMinutes() / 60 + f.getSeconds() / 3600;
}

/** Valor de referencia: el último registro manual si es válido, si no uno típico según la fase. */
function referencia(p: PilaResumen) {
  const r = rng(hash(p.id + "ref"));
  const base = temperaturaBase(p);
  const hum = p.ultimo?.Humedad;
  const ph = p.ultimo?.pH;
  return {
    temp: base,
    humedad: hum && hum > 5 && hum <= 100 ? hum : 50 + r() * 12,
    // En fase termófila el pH tiende a subir por la liberación de amoníaco
    ph: ph && ph >= 4 && ph <= 10 ? ph : base > 45 ? 7.9 + r() * 0.5 : 7.1 + r() * 0.6,
  };
}

/** Lectura que daría el bastón en el instante `fecha` (sin ruido de medición). */
export function lecturaEn(p: PilaResumen, fecha: Date, origen: LecturaBaston["origen"] = "auto"): LecturaBaston {
  const t = fecha.getTime() / HORA_MS;
  const h = horaDelDia(fecha);
  const id = hash(p.id);
  const ref = referencia(p);
  const activa = esActiva(p.estado);
  const dia = Math.sin(((h - 9) / 24) * Math.PI * 2); // máximo hacia las 15 h
  const ambiente = 22 + 4 * dia;

  const medio = activa ? ref.temp + 3 + 0.4 * dia + 1.2 * deriva(id + 1, t) : ref.temp + 0.3 * dia + 0.5 * deriva(id + 1, t);
  const superficie = activa
    ? Math.max(ambiente + 1, ref.temp - 8 + 2.2 * dia + 1.0 * deriva(id + 2, t))
    : ambiente + 0.6 * deriva(id + 2, t);
  const fondo = activa ? ref.temp - 2 + 0.15 * dia + 0.8 * deriva(id + 3, t) : ref.temp - 1 + 0.4 * deriva(id + 3, t);

  // La humedad baja despacio durante el día por evaporación en las horas de calor
  const humedad = ref.humedad - 1.5 * Math.max(0, dia) + 2 * deriva(id + 4, t);
  const ph = ref.ph + 0.08 * deriva(id + 5, t);

  // Sol y nubes: irradiancia de 0 a 1 entre las 6 y las 18 h
  const sol = Math.max(0, Math.sin(((h - 6) / 12) * Math.PI));
  const nubes = 0.75 + 0.25 * deriva(id + 6, t * 3);
  const irr = sol * nubes;
  const panelV = irr > 0.03 ? 5.2 + 0.9 * Math.min(1, irr * 1.6) : 0.4 * irr;
  const panelmA = irr > 0.03 ? 330 * irr : 0;

  // La batería se carga con el sol y se descarga poco de noche (el bastón duerme)
  const socBase = 68 + (id % 20);
  const bateriaPct = Math.max(5, Math.min(100, socBase + 9 * Math.sin(((h - 11) / 24) * Math.PI * 2)));
  const bateriaV = 3.45 + 0.72 * (bateriaPct / 100);

  const rssi = -84 - (id % 22) + 2 * deriva(id + 7, t * 2);
  const snr = Math.max(-5, 10 - (Math.abs(rssi) - 80) / 3);

  const f1 = (v: number) => Math.round(v * 10) / 10;
  const f2 = (v: number) => Math.round(v * 100) / 100;
  return {
    fecha,
    origen,
    superficie: f1(superficie),
    medio: f1(medio),
    fondo: f1(fondo),
    humedad: f1(Math.max(15, Math.min(90, humedad))),
    ph: f2(ph),
    bateriaV: f2(bateriaV),
    bateriaPct: Math.round(bateriaPct),
    panelV: f2(panelV),
    panelmA: Math.round(panelmA),
    rssi: Math.round(rssi),
    snr: f1(snr),
  };
}

/** Hora de la última lectura programada antes de `ahora` (cada INTERVALO_H horas, con un desfase por bastón). */
export function ultimaProgramada(p: PilaResumen, ahora: Date) {
  const desfaseMin = hash(p.id + "min") % 6; // los bastones no transmiten todos en el mismo minuto
  const f = new Date(ahora);
  f.setMinutes(desfaseMin, 0, 0);
  f.setHours(Math.floor(f.getHours() / INTERVALO_H) * INTERVALO_H);
  if (f > ahora) f.setTime(f.getTime() - INTERVALO_H * HORA_MS);
  return f;
}

/** Lecturas programadas de las últimas `n` ventanas, de la más reciente a la más antigua. */
export function historial(p: PilaResumen, ahora: Date, n = 6) {
  const ult = ultimaProgramada(p, ahora);
  return Array.from({ length: n }, (_, k) => lecturaEn(p, new Date(ult.getTime() - k * INTERVALO_H * HORA_MS)));
}

/** Lectura pedida ahora mismo: el valor real más el ruido propio de cada sensor. */
export function medirAhora(p: PilaResumen) {
  const l = lecturaEn(p, new Date(), "manual");
  const ruido = (a: number) => (Math.random() - 0.5) * 2 * a;
  const f1 = (v: number) => Math.round(v * 10) / 10;
  return {
    ...l,
    superficie: f1(l.superficie + ruido(0.15)),
    medio: f1(l.medio + ruido(0.1)),
    fondo: f1(l.fondo + ruido(0.1)),
    humedad: f1(l.humedad + ruido(0.6)),
    ph: Math.round((l.ph + ruido(0.03)) * 100) / 100,
    rssi: l.rssi + Math.round(ruido(2)),
  };
}

// ---------- Secuencia de "Tomar datos ahora" ----------
export interface Etapa {
  texto: string;
  detalle: string;
  /** Duración real de esta etapa en segundos. */
  dur: number;
  /** Duración nominal, para el ancho de la etapa en la barra. */
  nominal: number;
  falla?: boolean;
}

/**
 * Pasos reales de una lectura bajo demanda. El tiempo más largo es esperar la
 * ventana de escucha del bastón (abre la radio cada VENTANA_ESCUCHA_S segundos);
 * después, la sonda de pH necesita unos segundos para estabilizarse.
 */
export function planificarLectura(): Etapa[] {
  const r = Math.random;
  const espera = () => 0.6 + r() * (VENTANA_ESCUCHA_S - 0.6);
  const etapas: Etapa[] = [
    { texto: "Llamando al bastón", detalle: "El nodo maestro envía la señal de activación por LoRa 915 MHz", dur: 0.7 + r() * 0.3, nominal: 1 },
  ];
  // En ~1 de cada 10 llamadas el bastón no oye la primera señal (interferencia, colisión)
  if (r() < 0.1) {
    etapas.push({
      texto: "Sin respuesta · reintentando (2/3)",
      detalle: `No hubo respuesta en la ventana de ${VENTANA_ESCUCHA_S} s`,
      dur: VENTANA_ESCUCHA_S + 1,
      nominal: VENTANA_ESCUCHA_S,
      falla: true,
    });
  }
  etapas.push(
    {
      texto: "Esperando a que el bastón despierte",
      detalle: `El bastón abre su radio cada ${VENTANA_ESCUCHA_S} s para ahorrar batería`,
      dur: espera(),
      nominal: VENTANA_ESCUCHA_S,
    },
    { texto: "Bastón despierto · encendiendo sensores", detalle: "Se alimentan las sondas y el módulo de pH", dur: 0.5 + r() * 0.2, nominal: 0.6 },
    { texto: "Midiendo temperatura", detalle: "3 sondas DS18B20 en el bus 1-Wire · conversión de 12 bits", dur: 0.85 + r() * 0.1, nominal: 0.9 },
    { texto: "Midiendo humedad", detalle: "Promedio de 16 muestras del sensor capacitivo", dur: 0.4 + r() * 0.2, nominal: 0.5 },
    { texto: "Estabilizando sonda de pH", detalle: "Espera hasta que la lectura varíe menos de 0,02 pH", dur: 3.5 + r() * 2.5, nominal: 5 },
    { texto: "Transmitiendo datos", detalle: "Paquete de 32 bytes por LoRa (SF9) y confirmación del nodo", dur: 0.45 + r() * 0.35, nominal: 0.7 },
    { texto: "Sincronizando con el nodo maestro", detalle: "Se guarda la lectura en la memoria del nodo", dur: 0.4 + r() * 0.3, nominal: 0.6 },
  );
  return etapas;
}

// ---------- Formato ----------
export function fmtHoraMin(f: Date) {
  return f.toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit", hour12: false });
}

export function hace(f: Date, ahora: Date) {
  const min = Math.max(0, Math.round((ahora.getTime() - f.getTime()) / 60000));
  if (min < 1) return "hace menos de 1 min";
  if (min < 60) return `hace ${min} min`;
  const h = Math.floor(min / 60);
  return `hace ${h} h ${min % 60} min`;
}

export function proximaProgramada(p: PilaResumen, ahora: Date) {
  return new Date(ultimaProgramada(p, ahora).getTime() + INTERVALO_H * HORA_MS);
}
