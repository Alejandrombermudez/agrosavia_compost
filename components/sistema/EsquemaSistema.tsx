"use client";

import type { PilaResumen } from "@/lib/planta";
import { fmtHoraMin, type LecturaBaston } from "@/lib/sistema";
import { Antena, EtiquetaGlobal, K, Rejilla, Union } from "./kicad";

interface Props {
  pilas: PilaResumen[];
  lecturas: Record<string, LecturaBaston>;
  seleccion: string | null;
  /** Bastón al que se le están pidiendo datos en este momento. */
  consultando: string | null;
  onSelect: (id: string | null) => void;
}

const W = 1120;
const H = 760;
const BUS_Y = 380;
const BUS_X0 = 336;
const BUS_X1 = 1060;
const COLS = [420, 590, 760, 930];
const BW = 150; // ancho de un bastón
const BH = 176; // alto de un bastón
const FILA_A = 124; // borde superior de la fila A (arriba del bus)
const FILA_B = 460; // borde superior de la fila B (debajo del bus)

function posicion(i: number) {
  const cx = COLS[i % 4];
  const arriba = i < 4;
  return { cx, x: cx - BW / 2, y: arriba ? FILA_A : FILA_B, arriba };
}

/** Esquema general del sistema: nodo maestro, enlace LoRa y los 8 bastones. */
export default function EsquemaSistema({ pilas, lecturas, seleccion, consultando, onSelect }: Props) {
  const iConsulta = pilas.findIndex((p) => p.id === consultando);
  const xConsulta = iConsulta >= 0 ? posicion(iConsulta).cx : null;

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="h-full w-full select-none"
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label="Esquema del sistema de monitoreo"
      onClick={() => onSelect(null)}
    >
      <style>{`
        .rf { stroke-dasharray: 8 5; }
        .rf-activo { stroke-dasharray: 8 5; animation: rf 0.6s linear infinite; }
        @keyframes rf { to { stroke-dashoffset: -13; } }
      `}</style>
      <Rejilla id="rejilla-sistema" />
      <rect width={W} height={H} fill={K.fondo} />
      <rect width={W} height={H} fill="url(#rejilla-sistema)" />
      <Marco />

      {/* Alimentación del nodo maestro */}
      <Bloque x={60} y={150} w={220} h={70} ref_="PS1" valor="FUENTE_12V">
        <Linea y={172} t="Red 120 VAC → 12 VDC 2 A" />
        <Linea y={188} t="UPS: batería 12 V 7 Ah" />
        <Linea y={204} t="Autonomía sin red ≈ 30 h" tenue />
      </Bloque>
      <line x1={170} y1={220} x2={170} y2={290} stroke={K.cable} strokeWidth={1.6} />
      <text x={176} y={258} fontFamily={K.fuente} fontSize={10} fill={K.texto}>
        +12V
      </text>

      {/* Nodo maestro */}
      <Bloque x={60} y={290} w={220} h={180} ref_="U1" valor="NODO_MAESTRO">
        <Linea y={312} t="ESP32-S3 · controlador" />
        <Linea y={328} t="SX1262 · LoRa 915 MHz" />
        <Linea y={344} t="microSD 32 GB · registro" />
        <Linea y={360} t="RTC DS3231 · hora" />
        <Linea y={376} t="Wi-Fi AP: COMPOST-AGRO" />
        <Linea y={400} t={`Bastones enlazados: ${pilas.length}`} tenue />
        <Linea y={416} t="Lectura automática: c/2 h" tenue />
        <text x={70} y={456} fontFamily={K.fuente} fontSize={10} fill={consultando ? K.activo : K.ok}>
          {consultando ? "● CONSULTANDO BASTÓN" : "● EN LÍNEA · ESCUCHANDO"}
        </text>
        {/* Pin hacia la antena LoRa */}
        <line x1={280} y1={BUS_Y} x2={BUS_X0 - 16} y2={BUS_Y} stroke={K.cable} strokeWidth={1.6} />
        <text x={284} y={BUS_Y - 5} fontFamily={K.fuente} fontSize={9} fill={K.tenue}>
          RF_OUT
        </text>
      </Bloque>
      <g transform={`rotate(90 ${BUS_X0 - 16} ${BUS_Y})`}>
        <Antena x={BUS_X0 - 16} y={BUS_Y} />
      </g>
      <text x={BUS_X0 - 30} y={BUS_Y + 30} fontFamily={K.fuente} fontSize={10} fill={K.ref}>
        ANT1
      </text>

      {/* Wi-Fi hacia el celular del operario */}
      <line x1={170} y1={470} x2={170} y2={540} stroke={K.bus} strokeWidth={1.6} className="rf" />
      <text x={176} y={510} fontFamily={K.fuente} fontSize={10} fill={K.bus}>
        Wi-Fi 2,4 GHz
      </text>
      <Bloque x={60} y={540} w={220} h={70} ref_="J1" valor="CELULAR_OPERARIO">
        <Linea y={562} t="Descarga diaria · 07:00" />
        <Linea y={578} t="Sube los datos a la nube" />
      </Bloque>
      <line x1={170} y1={610} x2={170} y2={650} stroke={K.cable} strokeWidth={1.6} />
      <EtiquetaGlobal x={170} y={650} texto="FIRESTORE · pilas_compost" lado="der" />

      {/* Enlace de radio: bus discontinuo porque es inalámbrico */}
      <line x1={BUS_X0} y1={BUS_Y} x2={BUS_X1} y2={BUS_Y} stroke={K.bus} strokeWidth={3} className="rf" />
      {xConsulta !== null && (
        <line x1={BUS_X0} y1={BUS_Y} x2={xConsulta} y2={BUS_Y} stroke={K.activo} strokeWidth={3.4} className="rf-activo" />
      )}
      <text x={COLS[0] + 14} y={BUS_Y - 8} fontFamily={K.fuente} fontSize={10} fill={K.bus}>
        LoRa 915 MHz (RF)
      </text>

      {pilas.map((p, i) => (
        <Baston
          key={p.id}
          p={p}
          i={i}
          lect={lecturas[p.id]}
          seleccionado={seleccion === p.id}
          consultando={consultando === p.id}
          onSelect={onSelect}
        />
      ))}

      <Cajetin />
    </svg>
  );
}

function Baston({
  p,
  i,
  lect,
  seleccionado,
  consultando,
  onSelect,
}: {
  p: PilaResumen;
  i: number;
  lect?: LecturaBaston;
  seleccionado: boolean;
  consultando: boolean;
  onSelect: (id: string | null) => void;
}) {
  const { cx, x, y, arriba } = posicion(i);
  const borde = arriba ? y + BH : y; // lado del bastón que mira al bus
  const antY = arriba ? borde + 26 : borde - 26; // punta de la antena
  const filas: [string, string, string][] = lect
    ? [
        ["TS1", "sup", `${lect.superficie.toFixed(1)} °C`],
        ["TS2", "med", `${lect.medio.toFixed(1)} °C`],
        ["TS3", "fon", `${lect.fondo.toFixed(1)} °C`],
        ["HS1", "hum", `${lect.humedad.toFixed(1)} %`],
        ["PH1", "pH", lect.ph.toFixed(2)],
        ["BT1", "bat", `${lect.bateriaV.toFixed(2)} V`],
      ]
    : [];
  const trazo = consultando ? K.activo : seleccionado ? K.seleccion : K.cuerpo;

  return (
    <g
      className="cursor-pointer"
      onClick={(e) => {
        e.stopPropagation();
        onSelect(p.id);
      }}
    >
      {/* Antena y bajada al bus */}
      <g transform={arriba ? `rotate(180 ${cx} ${borde})` : undefined}>
        <Antena x={cx} y={borde} color={trazo} />
      </g>
      <line
        x1={cx}
        y1={antY}
        x2={cx}
        y2={BUS_Y}
        stroke={consultando ? K.activo : K.bus}
        strokeWidth={consultando ? 2.6 : 1.8}
        className={consultando ? "rf-activo" : "rf"}
      />
      <Union x={cx} y={BUS_Y} color={consultando ? K.activo : K.bus} />

      {/* Referencia y valor, como en un símbolo de KiCad */}
      <text x={x} y={y - 7} fontFamily={K.fuente} fontSize={11} fill={K.ref}>
        B{i + 1}
      </text>
      <text x={x + BW} y={y - 7} textAnchor="end" fontFamily={K.fuente} fontSize={11} fill={K.valor}>
        {p.nombre}
      </text>

      <rect
        x={x}
        y={y}
        width={BW}
        height={BH}
        fill={seleccionado ? "#eef4ff" : K.relleno}
        stroke={trazo}
        strokeWidth={seleccionado || consultando ? 2.6 : 1.4}
      />
      <text x={x + 8} y={y + 16} fontFamily={K.fuente} fontSize={10.5} fontWeight={700} fill={K.texto}>
        BASTÓN · 3T+HUM+pH
      </text>
      <line x1={x} y1={y + 23} x2={x + BW} y2={y + 23} stroke={trazo} strokeWidth={0.8} />

      {filas.map(([ref, nom, val], k) => {
        const fy = y + 40 + k * 17;
        return (
          <g key={ref}>
            <line x1={x - 10} y1={fy - 3.5} x2={x} y2={fy - 3.5} stroke={K.pin} strokeWidth={1.2} />
            <text x={x + 7} y={fy} fontFamily={K.fuente} fontSize={10} fill={K.ref}>
              {ref}
            </text>
            <text x={x + 36} y={fy} fontFamily={K.fuente} fontSize={10} fill={K.tenue}>
              {nom}
            </text>
            <text x={x + BW - 7} y={fy} textAnchor="end" fontFamily={K.fuente} fontSize={10.5} fill={K.texto}>
              {val}
            </text>
          </g>
        );
      })}

      <line x1={x} y1={y + BH - 26} x2={x + BW} y2={y + BH - 26} stroke={trazo} strokeWidth={0.8} />
      <text x={x + 7} y={y + BH - 10} fontFamily={K.fuente} fontSize={9.5} fill={consultando ? K.activo : K.tenue}>
        {consultando ? "● DESPERTANDO / MIDIENDO" : lect ? `○ DORMIDO · últ. ${fmtHoraMin(lect.fecha)}` : "○ SIN DATOS"}
      </text>
    </g>
  );
}

/** Rectángulo de símbolo con referencia arriba a la izquierda y valor arriba a la derecha. */
function Bloque({
  x,
  y,
  w,
  h,
  ref_,
  valor,
  children,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  ref_: string;
  valor: string;
  children?: React.ReactNode;
}) {
  return (
    <g>
      <text x={x} y={y - 7} fontFamily={K.fuente} fontSize={11} fill={K.ref}>
        {ref_}
      </text>
      <text x={x + w} y={y - 7} textAnchor="end" fontFamily={K.fuente} fontSize={11} fill={K.valor}>
        {valor}
      </text>
      <rect x={x} y={y} width={w} height={h} fill={K.relleno} stroke={K.cuerpo} strokeWidth={1.4} />
      {children}
    </g>
  );
}

function Linea({ y, t, tenue }: { y: number; t: string; tenue?: boolean }) {
  return (
    <text x={70} y={y} fontFamily={K.fuente} fontSize={10.5} fill={tenue ? K.tenue : K.texto}>
      {t}
    </text>
  );
}

/** Marco de hoja con columnas numeradas y filas con letra. */
function Marco() {
  const cols = 6;
  const filas = 4;
  const ix0 = 22, iy0 = 22, ix1 = W - 22, iy1 = H - 22;
  const cw = (ix1 - ix0) / cols;
  const fh = (iy1 - iy0) / filas;
  return (
    <g fontFamily={K.fuente} fontSize={10} fill={K.marco}>
      <rect x={8} y={8} width={W - 16} height={H - 16} fill="none" stroke={K.marco} strokeWidth={1} />
      <rect x={ix0} y={iy0} width={ix1 - ix0} height={iy1 - iy0} fill="none" stroke={K.marco} strokeWidth={1} />
      {Array.from({ length: cols }, (_, c) => (
        <g key={c}>
          {c > 0 && (
            <>
              <line x1={ix0 + c * cw} y1={8} x2={ix0 + c * cw} y2={iy0} stroke={K.marco} />
              <line x1={ix0 + c * cw} y1={iy1} x2={ix0 + c * cw} y2={H - 8} stroke={K.marco} />
            </>
          )}
          <text x={ix0 + (c + 0.5) * cw} y={18.5} textAnchor="middle">{c + 1}</text>
          <text x={ix0 + (c + 0.5) * cw} y={H - 11.5} textAnchor="middle">{c + 1}</text>
        </g>
      ))}
      {Array.from({ length: filas }, (_, f) => (
        <g key={f}>
          {f > 0 && (
            <>
              <line x1={8} y1={iy0 + f * fh} x2={ix0} y2={iy0 + f * fh} stroke={K.marco} />
              <line x1={ix1} y1={iy0 + f * fh} x2={W - 8} y2={iy0 + f * fh} stroke={K.marco} />
            </>
          )}
          <text x={15} y={iy0 + (f + 0.5) * fh + 3.5} textAnchor="middle">{"ABCD"[f]}</text>
          <text x={W - 15} y={iy0 + (f + 0.5) * fh + 3.5} textAnchor="middle">{"ABCD"[f]}</text>
        </g>
      ))}
    </g>
  );
}

/** Cajetín de la hoja (abajo a la derecha). */
function Cajetin() {
  const x = 762, y = 656, w = W - 22 - 762, h = H - 22 - 656;
  const hoy = new Date().toISOString().slice(0, 10);
  return (
    <g fontFamily={K.fuente} fill={K.texto}>
      <rect x={x} y={y} width={w} height={h} fill={K.fondo} stroke={K.marco} strokeWidth={1} />
      <line x1={x} y1={y + 28} x2={x + w} y2={y + 28} stroke={K.marco} />
      <line x1={x} y1={y + 52} x2={x + w} y2={y + 52} stroke={K.marco} />
      <line x1={x + 210} y1={y + 28} x2={x + 210} y2={y + h} stroke={K.marco} />
      <text x={x + 6} y={y + 12} fontSize={8.5} fill={K.tenue}>Título:</text>
      <text x={x + 6} y={y + 24} fontSize={11} fontWeight={700}>Monitoreo automático de pilas de compost</text>
      <text x={x + 6} y={y + 44} fontSize={10}>Agrosavia · prototipo de sistema</text>
      <text x={x + 216} y={y + 44} fontSize={10}>Rev: A</text>
      <text x={x + 6} y={y + 68} fontSize={10}>Fecha: {hoy}</text>
      <text x={x + 216} y={y + 68} fontSize={10}>Hoja: 1/1</text>
    </g>
  );
}
