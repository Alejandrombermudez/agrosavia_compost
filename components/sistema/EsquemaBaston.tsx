"use client";

import { SENSORES_BASTON, type LecturaBaston } from "@/lib/sistema";
import { Antena, K, Rejilla, Union } from "./kicad";

// Escala del dibujo: 1 m = 200 unidades. La superficie de la pila está en y = 300.
const SUP = 300;
const M = 200;
const TX = 95; // eje del tubo
const PUNTA = SUP + 1.4 * M;
const MASTIL = SUP - 0.9 * M;

// Posición vertical de cada etiqueta (se separan las que quedan muy juntas)
const ETIQUETA_Y: Record<string, number> = { superficie: 350, humedad: 392, ph: 432, medio: 472, fondo: 562 };

const f = K.fuente;

/** Corte del bastón: tubo con sensores a cada profundidad, caja electrónica, panel solar y antena. */
export default function EsquemaBaston({ lect, refB, nombre }: { lect: LecturaBaston; refB: string; nombre: string }) {
  const valor = (k: (typeof SENSORES_BASTON)[number]["k"]) =>
    k === "humedad" ? `${lect.humedad.toFixed(1)} %` : k === "ph" ? `pH ${lect.ph.toFixed(2)}` : `${lect[k].toFixed(1)} °C`;

  return (
    <svg viewBox="0 0 430 615" className="w-full" role="img" aria-label={`Esquema del bastón ${refB}`}>
      <Rejilla id="rejilla-baston" />
      <defs>
        <pattern id="rayado" width={8} height={8} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1={4} y1={0} x2={4} y2={8} stroke="#a89a78" strokeWidth={1} />
        </pattern>
      </defs>
      <rect width={430} height={615} fill={K.fondo} />
      <rect width={430} height={615} fill="url(#rejilla-baston)" />

      {/* Corte de la pila */}
      <rect x={48} y={SUP} width={122} height={PUNTA - SUP + 14} fill="url(#rayado)" />
      <line x1={40} y1={SUP} x2={182} y2={SUP} stroke={K.texto} strokeWidth={1.4} />
      <text x={50} y={SUP - 5} fontFamily={f} fontSize={9} fill={K.tenue}>
        superficie
      </text>
      <text x={109} y={PUNTA + 26} textAnchor="middle" fontFamily={f} fontSize={9} fill={K.tenue}>
        compost (corte)
      </text>

      {/* Cotas */}
      <Cota y0={MASTIL} y1={SUP} texto="0,90 m" />
      <Cota y0={SUP} y1={PUNTA} texto="1,40 m" />

      {/* Tubo de acero inoxidable con punta */}
      <path
        d={`M ${TX - 6} ${MASTIL} V ${PUNTA} L ${TX} ${PUNTA + 12} L ${TX + 6} ${PUNTA} V ${MASTIL} Z`}
        fill="#e6e4dc"
        stroke={K.cuerpo}
        strokeWidth={1.4}
      />
      {/* Cable interno de los sensores */}
      <line x1={TX} y1={MASTIL + 30} x2={TX} y2={PUNTA - 20} stroke={K.cable} strokeWidth={1.2} strokeDasharray="4 3" />

      {/* Sensores */}
      {SENSORES_BASTON.map((s) => {
        const y = SUP + s.prof * M;
        const ly = ETIQUETA_Y[s.k];
        return (
          <g key={s.k}>
            <rect x={TX - 9} y={y - 5} width={18} height={10} fill={K.relleno} stroke={K.cuerpo} strokeWidth={1.2} />
            <polyline points={`${TX + 9},${y} 176,${y} 188,${ly - 4} 194,${ly - 4}`} fill="none" stroke={K.cuerpo} strokeWidth={0.8} />
            <text x={198} y={ly} fontFamily={f} fontSize={10.5} fill={K.ref}>
              {s.ref}
            </text>
            <text x={232} y={ly} fontFamily={f} fontSize={10} fill={K.tenue}>
              {s.prof.toFixed(1).replace(".", ",")} m
            </text>
            <text x={418} y={ly} textAnchor="end" fontFamily={f} fontSize={11} fontWeight={700} fill={K.texto}>
              {valor(s.k)}
            </text>
            <text x={198} y={ly + 13} fontFamily={f} fontSize={9} fill={K.tenue}>
              {s.tipo}
            </text>
          </g>
        );
      })}

      {/* Panel solar sobre el mástil */}
      <line x1={TX} y1={MASTIL} x2={TX} y2={MASTIL - 14} stroke={K.cuerpo} strokeWidth={2} />
      <g transform={`rotate(-14 ${TX} ${MASTIL - 18})`}>
        <rect x={TX - 48} y={MASTIL - 22} width={96} height={8} fill="#dfe6f2" stroke={K.cuerpo} strokeWidth={1.4} />
        {[1, 2, 3, 4, 5].map((k) => (
          <line key={k} x1={TX - 48 + k * 16} y1={MASTIL - 22} x2={TX - 48 + k * 16} y2={MASTIL - 14} stroke={K.cuerpo} strokeWidth={0.6} />
        ))}
      </g>
      <text x={40} y={MASTIL - 52} fontFamily={f} fontSize={10.5} fill={K.ref}>
        PV1
      </text>
      <text x={40} y={MASTIL - 40} fontFamily={f} fontSize={9.5} fill={K.texto}>
        6 V · 2 W
      </text>

      {/* Cable de sensores desde el tubo hacia la caja */}
      <polyline points={`${TX + 6},${MASTIL + 30} 176,${MASTIL + 30} 176,95 192,95`} fill="none" stroke={K.cable} strokeWidth={1.4} />
      <polyline points={`176,${MASTIL + 30} 176,230 192,230`} fill="none" stroke={K.cable} strokeWidth={1.4} />
      <Union x={176} y={MASTIL + 30} />
      <text x={110} y={MASTIL + 44} fontFamily={f} fontSize={8.5} fill={K.tenue}>
        cable 6 hilos
      </text>

      {/* Cable del panel solar hacia el MPPT */}
      <polyline points={`${TX + 44},${MASTIL - 30} ${TX + 48},${MASTIL - 30} ${TX + 48},24 342,24 342,60`} fill="none" stroke={K.cable} strokeWidth={1.4} />
      <text x={156} y={20} fontFamily={f} fontSize={8.5} fill={K.tenue}>
        PV+ / PV−
      </text>

      {/* Caja electrónica */}
      <text x={186} y={36} fontFamily={f} fontSize={10.5} fill={K.ref}>
        A1
      </text>
      <text x={396} y={36} textAnchor="end" fontFamily={f} fontSize={10.5} fill={K.valor}>
        CAJA_IP65 · {refB} {nombre}
      </text>
      <rect x={186} y={42} width={210} height={218} fill="none" stroke={K.hoja} strokeWidth={1.4} strokeDasharray="6 3" />

      <Chip x={200} y={60} w={88} ref_="U1" nombre="ESP32-C3" valor="sueño 8 µA" />
      <Chip x={200} y={126} w={88} ref_="U5" nombre="LDO 3V3" valor="MCP1700" />
      <Chip x={200} y={192} w={88} ref_="U3" nombre="ADS1115" valor="ADC 16 bit" />
      <Chip x={300} y={60} w={84} ref_="U4" nombre="MPPT CN3791" valor={`${lect.panelV.toFixed(1)} V ${lect.panelmA} mA`} />
      <Chip x={300} y={126} w={84} ref_="BT1" nombre="18650 Li-ion" valor={`${lect.bateriaV.toFixed(2)} V ${lect.bateriaPct} %`} />
      <Chip x={300} y={192} w={84} ref_="U2" nombre="SX1262 LoRa" valor={`${lect.rssi} dBm`} />

      {/* Cableado interno */}
      <Cable pts="192,95 200,95" etiqueta="1-Wire" ex={146} ey={104} />
      <Cable pts="192,230 200,230" etiqueta="analóg." ex={148} ey={244} />
      <Cable pts="342,106 342,126" etiqueta="carga" ex={346} ey={119} />
      <Cable pts="300,149 288,149" etiqueta="" />
      <text x={290} y={145} fontFamily={f} fontSize={7.5} fill={K.tenue} textAnchor="middle">
        VBAT
      </text>
      <Cable pts="244,126 244,106" etiqueta="3V3" ex={248} ey={119} />
      <Cable pts="200,215 194,215 194,83 200,83" etiqueta="" />
      <text x={198} y={185} fontFamily={f} fontSize={8} fill={K.tenue}>
        I2C
      </text>
      <Cable pts="300,205 294,205 294,90 288,90" etiqueta="SPI" ex={297} ey={185} />
      <Cable pts="384,215 410,215" etiqueta="" />
      <Antena x={410} y={215} />
      <text x={402} y={238} fontFamily={f} fontSize={9} fill={K.ref}>
        ANT
      </text>

      <text x={192} y={254} fontFamily={f} fontSize={8.5} fill={K.tenue}>
        IP65 · prensaestopas · SNR {lect.snr.toFixed(1)} dB
      </text>
    </svg>
  );
}

function Chip({ x, y, w, ref_, nombre, valor }: { x: number; y: number; w: number; ref_: string; nombre: string; valor: string }) {
  return (
    <g fontFamily={f}>
      <rect x={x} y={y} width={w} height={46} fill={K.relleno} stroke={K.cuerpo} strokeWidth={1.2} />
      <text x={x + 5} y={y + 13} fontSize={9.5} fill={K.ref}>
        {ref_}
      </text>
      <text x={x + 5} y={y + 26} fontSize={9.5} fill={K.texto}>
        {nombre}
      </text>
      <text x={x + 5} y={y + 39} fontSize={9.5} fontWeight={700} fill={K.texto}>
        {valor}
      </text>
    </g>
  );
}

function Cable({ pts, etiqueta, ex, ey }: { pts: string; etiqueta: string; ex?: number; ey?: number }) {
  return (
    <g>
      <polyline points={pts} fill="none" stroke={K.cable} strokeWidth={1.4} />
      {etiqueta && ex !== undefined && ey !== undefined && (
        <text x={ex} y={ey} fontFamily={f} fontSize={8} fill={K.tenue}>
          {etiqueta}
        </text>
      )}
    </g>
  );
}

function Cota({ y0, y1, texto }: { y0: number; y1: number; texto: string }) {
  const x = 24;
  return (
    <g stroke={K.texto} strokeWidth={0.8} fill={K.texto}>
      <line x1={x - 5} y1={y0} x2={x + 14} y2={y0} />
      <line x1={x - 5} y1={y1} x2={x + 14} y2={y1} />
      <line x1={x} y1={y0 + 6} x2={x} y2={y1 - 6} />
      <path d={`M ${x} ${y0} l -3 7 h 6 Z`} stroke="none" />
      <path d={`M ${x} ${y1} l -3 -7 h 6 Z`} stroke="none" />
      <text
        x={x - 4}
        y={(y0 + y1) / 2}
        transform={`rotate(-90 ${x - 4} ${(y0 + y1) / 2})`}
        textAnchor="middle"
        fontFamily={f}
        fontSize={9.5}
        stroke="none"
      >
        {texto}
      </text>
    </g>
  );
}
