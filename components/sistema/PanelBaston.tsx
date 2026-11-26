"use client";

import { useEffect, useState } from "react";
import type { PilaResumen } from "@/lib/planta";
import {
  INTERVALO_H,
  fmtHoraMin,
  hace,
  historial,
  proximaProgramada,
  type Etapa,
  type LecturaBaston,
} from "@/lib/sistema";
import EsquemaBaston from "./EsquemaBaston";

export interface Consulta {
  id: string;
  etapas: Etapa[];
  /** performance.now() al iniciar. */
  t0: number;
}

export interface Resultado {
  id: string;
  segundos: number;
  anterior: LecturaBaston;
}

interface Props {
  pila: PilaResumen;
  refB: string;
  lect: LecturaBaston;
  ahora: Date;
  consulta: Consulta | null;
  resultado: Resultado | null;
  onTomar: () => void;
  onClose: () => void;
}

export default function PanelBaston({ pila, refB, lect, ahora, consulta, resultado, onTomar, onClose }: Props) {
  const propia = consulta?.id === pila.id;
  const ocupado = consulta !== null && !propia;
  const res = resultado?.id === pila.id && !propia ? resultado : null;
  const hist = historial(pila, ahora, 6);

  return (
    <div className="space-y-4 p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-mono text-xs text-teal-700">{refB}</p>
          <h2 className="text-lg font-bold leading-tight text-gray-900">{pila.nombre}</h2>
          <p className="text-xs text-gray-500">
            {propia
              ? "Despierto · atendiendo la solicitud"
              : `Dormido · próxima lectura automática ${fmtHoraMin(proximaProgramada(pila, ahora))}`}
          </p>
        </div>
        <button onClick={onClose} className="rounded-full px-2 py-1 text-sm text-gray-400 hover:bg-gray-100 hover:text-gray-700" aria-label="Cerrar">
          ✕
        </button>
      </div>

      {/* Última lectura */}
      <section className="rounded-xl border border-gray-200">
        <div className="flex items-center justify-between border-b border-gray-100 px-3 py-2">
          <p className="text-xs font-semibold text-gray-700">
            {lect.origen === "manual" ? "Lectura bajo demanda" : "Última lectura automática"}
          </p>
          <p className="text-xs text-gray-500">
            {fmtHoraMin(lect.fecha)} · {hace(lect.fecha, ahora)}
          </p>
        </div>
        <div className="grid grid-cols-2 gap-px bg-gray-100">
          <Dato nombre="TS1 · Superficie" valor={lect.superficie} unidad="°C" antes={res?.anterior.superficie} />
          <Dato nombre="TS2 · Medio" valor={lect.medio} unidad="°C" antes={res?.anterior.medio} />
          <Dato nombre="TS3 · Fondo" valor={lect.fondo} unidad="°C" antes={res?.anterior.fondo} />
          <Dato nombre="HS1 · Humedad" valor={lect.humedad} unidad="%" antes={res?.anterior.humedad} />
          <Dato nombre="PH1 · pH" valor={lect.ph} decimales={2} antes={res?.anterior.ph} />
          <Dato nombre="BT1 · Batería" valor={lect.bateriaV} unidad="V" decimales={2} nota={`${lect.bateriaPct} %`} />
          <Dato nombre="PV1 · Panel solar" valor={lect.panelV} unidad="V" decimales={1} nota={`${lect.panelmA} mA`} />
          <Dato nombre="Señal LoRa" valor={lect.rssi} unidad="dBm" decimales={0} nota={`SNR ${lect.snr.toFixed(1)} dB`} />
        </div>
      </section>

      {/* Tomar datos ahora */}
      {propia && consulta ? (
        <Progreso consulta={consulta} />
      ) : (
        <div className="space-y-2">
          {res && (
            <div className="rounded-xl border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-800">
              <p className="font-semibold">✓ Conexión exitosa</p>
              <p className="text-xs text-green-700">
                Datos recibidos en {res.segundos.toFixed(1).replace(".", ",")} s y guardados en el nodo maestro. Las flechas comparan con
                la lectura anterior.
              </p>
            </div>
          )}
          <button
            onClick={onTomar}
            disabled={ocupado}
            className="w-full rounded-xl bg-agro-blue px-4 py-2.5 text-sm font-semibold text-white shadow hover:bg-agro-blue-dark disabled:cursor-not-allowed disabled:bg-gray-300"
          >
            {res ? "Tomar datos de nuevo" : "Tomar datos ahora"}
          </button>
          <p className="text-center text-[11px] text-gray-500">
            {ocupado
              ? "El nodo maestro está atendiendo otro bastón. Espera a que termine."
              : `El bastón está dormido para ahorrar batería y mide solo cada ${INTERVALO_H} h. Al pedir datos se despierta, mide y responde.`}
          </p>
        </div>
      )}

      {/* Esquema del bastón: aparece tras una lectura exitosa */}
      {res && (
        <section>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">Esquema del bastón</h3>
          <div className="overflow-hidden rounded-xl border border-gray-200">
            <EsquemaBaston lect={lect} refB={refB} nombre={pila.nombre} />
          </div>
        </section>
      )}

      {/* Lecturas programadas */}
      <section>
        <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">
          Lecturas automáticas · cada {INTERVALO_H} h
        </h3>
        <table className="w-full text-right font-mono text-[11px]">
          <thead className="text-gray-500">
            <tr>
              <th className="py-1 text-left font-medium">Hora</th>
              <th className="font-medium">Sup</th>
              <th className="font-medium">Med</th>
              <th className="font-medium">Fon</th>
              <th className="font-medium">Hum</th>
              <th className="font-medium">pH</th>
            </tr>
          </thead>
          <tbody className="text-gray-800">
            {hist.map((h) => (
              <tr key={h.fecha.getTime()} className="border-t border-gray-100">
                <td className="py-1 text-left">{fmtHoraMin(h.fecha)}</td>
                <td>{h.superficie.toFixed(1)}</td>
                <td>{h.medio.toFixed(1)}</td>
                <td>{h.fondo.toFixed(1)}</td>
                <td>{h.humedad.toFixed(1)}</td>
                <td>{h.ph.toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-1 text-[11px] text-gray-400">Temperaturas en °C y humedad en %.</p>
      </section>
    </div>
  );
}

function Dato({
  nombre,
  valor,
  unidad = "",
  decimales = 1,
  nota,
  antes,
}: {
  nombre: string;
  valor: number;
  unidad?: string;
  decimales?: number;
  nota?: string;
  antes?: number;
}) {
  const delta = antes === undefined ? null : valor - antes;
  const umbral = decimales === 2 ? 0.005 : 0.05;
  return (
    <div className="bg-white px-3 py-2">
      <p className="text-[11px] text-gray-500">{nombre}</p>
      <p className="font-mono text-base font-semibold text-gray-900">
        {valor.toFixed(decimales)}
        {unidad && <span className="ml-1 text-xs font-normal text-gray-500">{unidad}</span>}
      </p>
      {delta !== null ? (
        <p className="font-mono text-[11px] text-gray-500">
          {Math.abs(delta) < umbral ? "= sin cambio" : `${delta > 0 ? "▲ +" : "▼ "}${delta.toFixed(decimales)}`}
        </p>
      ) : (
        nota && <p className="font-mono text-[11px] text-gray-500">{nota}</p>
      )}
    </div>
  );
}

/** Barra de progreso por etapas: cada tramo avanza al ritmo real de su etapa. */
function Progreso({ consulta }: { consulta: Consulta }) {
  const [t, setT] = useState(0);
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      setT((performance.now() - consulta.t0) / 1000);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [consulta.t0]);

  const { etapas } = consulta;
  const totalNominal = etapas.reduce((s, e) => s + e.nominal, 0);
  let inicio = 0;
  const tramos = etapas.map((e) => {
    const desde = inicio;
    inicio += e.dur;
    return { ...e, desde, avance: Math.max(0, Math.min(1, (t - desde) / e.dur)) };
  });
  const actual = tramos.find((e) => e.avance < 1) ?? tramos[tramos.length - 1];

  return (
    <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50/60 p-3">
      <div className="flex items-baseline justify-between gap-2">
        <p className={`text-sm font-semibold ${actual.falla ? "text-red-700" : "text-amber-900"}`}>{actual.texto}…</p>
        <p className="font-mono text-xs text-amber-800">{t.toFixed(1)} s</p>
      </div>
      <p className="-mt-2 text-xs text-amber-800/80">{actual.detalle}</p>

      <div className="flex h-2 gap-0.5 overflow-hidden rounded-full">
        {tramos.map((e, k) => (
          <div key={k} className="h-full bg-amber-200/70" style={{ width: `${(e.nominal / totalNominal) * 100}%` }}>
            <div className={`h-full ${e.falla ? "bg-red-400" : "bg-amber-500"}`} style={{ width: `${e.avance * 100}%` }} />
          </div>
        ))}
      </div>

      <ol className="space-y-1 text-xs">
        {tramos.map((e, k) => {
          const hecho = e.avance >= 1;
          const enCurso = e === actual && !hecho;
          return (
            <li key={k} className={`flex items-center gap-2 ${hecho || enCurso ? "text-gray-800" : "text-gray-400"}`}>
              <span className="w-4 text-center">
                {hecho ? (e.falla ? <span className="text-red-600">✕</span> : <span className="text-green-700">✓</span>) : enCurso ? "›" : "·"}
              </span>
              <span className="flex-1">{e.texto}</span>
              <span className="font-mono text-gray-400">{hecho ? `${e.dur.toFixed(1)} s` : ""}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
