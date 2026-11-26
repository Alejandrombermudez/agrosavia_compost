// Colores y piezas comunes de los esquemas, con la paleta por defecto de KiCad.
export const K = {
  fondo: "#f5f4ef",
  rejilla: "#c9c6bb",
  marco: "#840000",
  cuerpo: "#840000",
  relleno: "#ffffc2",
  pin: "#840000",
  cable: "#008400",
  bus: "#0000c8",
  ref: "#006464",
  valor: "#000000",
  texto: "#000000",
  tenue: "#6b6b6b",
  hoja: "#840084",
  rellenoHoja: "#ffffff",
  seleccion: "#0064ff",
  activo: "#c86400",
  ok: "#008400",
  fuente: "ui-monospace, SFMono-Regular, Consolas, 'Liberation Mono', monospace",
};

/** Rejilla de puntos como la del editor de esquemas. */
export function Rejilla({ id, paso = 10 }: { id: string; paso?: number }) {
  return (
    <defs>
      <pattern id={id} width={paso} height={paso} patternUnits="userSpaceOnUse">
        <circle cx={0.5} cy={0.5} r={0.55} fill={K.rejilla} />
      </pattern>
    </defs>
  );
}

/** Símbolo de antena (triángulo invertido sobre un mástil). */
export function Antena({ x, y, color = K.cuerpo }: { x: number; y: number; color?: string }) {
  return (
    <g stroke={color} strokeWidth={1.4} fill="none">
      <line x1={x} y1={y} x2={x} y2={y - 16} />
      <path d={`M ${x - 7} ${y - 26} L ${x + 7} ${y - 26} L ${x} ${y - 16} Z`} />
      <line x1={x} y1={y - 26} x2={x} y2={y - 16} />
    </g>
  );
}

/** Unión de cables (punto relleno). */
export function Union({ x, y, color = K.cable }: { x: number; y: number; color?: string }) {
  return <circle cx={x} cy={y} r={2.6} fill={color} />;
}

/** Etiqueta global de red (bandera con punta), como en KiCad. */
export function EtiquetaGlobal({ x, y, texto, lado = "der" }: { x: number; y: number; texto: string; lado?: "izq" | "der" }) {
  const w = texto.length * 6.2 + 14;
  const d = lado === "der" ? 1 : -1;
  const p = [
    [x, y],
    [x + d * 7, y - 7],
    [x + d * w, y - 7],
    [x + d * w, y + 7],
    [x + d * 7, y + 7],
  ]
    .map((q) => q.join(","))
    .join(" ");
  return (
    <g>
      <polygon points={p} fill="none" stroke={K.cuerpo} strokeWidth={1.1} />
      <text
        x={x + d * (w / 2 + 3.5)}
        y={y + 3.5}
        textAnchor="middle"
        fontFamily={K.fuente}
        fontSize={10}
        fill={K.texto}
      >
        {texto}
      </text>
    </g>
  );
}
