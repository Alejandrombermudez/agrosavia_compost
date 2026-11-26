"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { ordenarPilas, type PilaResumen } from "@/lib/planta";
import {
  INTERVALO_H,
  fmtHoraMin,
  lecturaEn,
  medirAhora,
  planificarLectura,
  ultimaProgramada,
  type LecturaBaston,
} from "@/lib/sistema";
import EsquemaSistema from "./EsquemaSistema";
import PanelBaston, { type Consulta, type Resultado } from "./PanelBaston";

export default function SistemaOperacion() {
  const [todas, setTodas] = useState<PilaResumen[]>([]);
  const [error, setError] = useState("");
  const [ahora, setAhora] = useState(() => new Date());
  const [seleccion, setSeleccion] = useState<string | null>(null);
  const [manuales, setManuales] = useState<Record<string, LecturaBaston>>({});
  const [consulta, setConsulta] = useState<Consulta | null>(null);
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const temporizador = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => {
    fetch("/api/planta")
      .then((r) => r.json())
      .then((d) => (Array.isArray(d) ? setTodas(d) : setError("No se pudieron cargar las pilas.")))
      .catch(() => setError("No se pudo conectar con la base de datos."));
  }, []);

  // El reloj avanza cada 20 s: los "hace X min" y las lecturas programadas se actualizan solos
  useEffect(() => {
    const id = setInterval(() => setAhora(new Date()), 20_000);
    return () => {
      clearInterval(id);
      clearTimeout(temporizador.current);
    };
  }, []);

  const pilas = useMemo(() => ordenarPilas(todas), [todas]);

  // Lectura vigente de cada bastón: la pedida a mano si es más reciente que la programada
  const lecturas = useMemo(() => {
    const out: Record<string, LecturaBaston> = {};
    for (const p of pilas) {
      const prog = ultimaProgramada(p, ahora);
      const man = manuales[p.id];
      out[p.id] = man && man.fecha >= prog ? man : lecturaEn(p, prog);
    }
    return out;
  }, [pilas, ahora, manuales]);

  const tomar = (p: PilaResumen) => {
    if (consulta) return;
    const etapas = planificarLectura();
    const total = etapas.reduce((s, e) => s + e.dur, 0);
    const anterior = lecturas[p.id];
    setResultado(null);
    setConsulta({ id: p.id, etapas, t0: performance.now() });
    temporizador.current = setTimeout(() => {
      const nueva = medirAhora(p);
      setManuales((m) => ({ ...m, [p.id]: nueva }));
      setAhora(new Date());
      setResultado({ id: p.id, segundos: total, anterior });
      setConsulta(null);
    }, total * 1000);
  };

  const i = pilas.findIndex((p) => p.id === seleccion);
  const pila = i >= 0 ? pilas[i] : null;

  return (
    <div className="fixed inset-0 flex flex-col bg-gray-50 text-gray-800">
      <header className="z-20 shrink-0 bg-agro-blue text-white shadow-lg">
        <div className="flex items-center gap-3 px-4 py-3">
          <div className="shrink-0 rounded-lg bg-white px-3 py-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo-agrosavia.png" alt="Agrosavia" className="h-5 w-auto sm:h-6" />
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-base font-bold leading-tight">Sistema en operación</h1>
            <p className="truncate text-xs text-blue-200">Esquema del monitoreo automático · datos simulados</p>
          </div>
          <Link
            href="/planta"
            className="ml-auto whitespace-nowrap rounded-full bg-white/15 px-3 py-1.5 text-xs font-semibold hover:bg-white/25"
          >
            Planta 3D
          </Link>
          <Link
            href="/"
            className="whitespace-nowrap rounded-full bg-agro-green px-3 py-1.5 text-xs font-semibold hover:bg-agro-green-dark"
          >
            Panel de datos
          </Link>
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <div className="relative min-h-0 min-w-0 flex-1 overflow-auto bg-[#f5f4ef]">
          {pilas.length > 0 ? (
            <EsquemaSistema
              pilas={pilas}
              lecturas={lecturas}
              seleccion={seleccion}
              consultando={consulta?.id ?? null}
              onSelect={setSeleccion}
            />
          ) : (
            <p className="p-6 font-mono text-sm text-gray-500">{error || "Cargando esquema…"}</p>
          )}
        </div>

        <aside className="h-[48vh] shrink-0 overflow-y-auto scrollbar-thin border-t border-gray-200 bg-white md:h-auto md:w-[400px] md:border-l md:border-t-0">
          {pila ? (
            <PanelBaston
              key={pila.id}
              pila={pila}
              refB={`B${i + 1}`}
              lect={lecturas[pila.id]}
              ahora={ahora}
              consulta={consulta}
              resultado={resultado}
              onTomar={() => tomar(pila)}
              onClose={() => setSeleccion(null)}
            />
          ) : (
            <Resumen pilas={pilas} lecturas={lecturas} consultando={consulta?.id ?? null} onSelect={setSeleccion} />
          )}
        </aside>
      </div>
    </div>
  );
}

function Resumen({
  pilas,
  lecturas,
  consultando,
  onSelect,
}: {
  pilas: PilaResumen[];
  lecturas: Record<string, LecturaBaston>;
  consultando: string | null;
  onSelect: (id: string) => void;
}) {
  return (
    <div className="space-y-4 p-4">
      <div>
        <h2 className="text-lg font-bold text-gray-900">Bastones</h2>
        <p className="text-xs text-gray-500">
          Cada bastón duerme y se despierta cada {INTERVALO_H} h para medir y enviar sus datos al nodo maestro. Selecciona uno para
          ver su última lectura o pedir datos ahora.
        </p>
      </div>
      <table className="w-full text-xs">
        <thead className="text-gray-500">
          <tr className="text-right">
            <th className="py-1 text-left font-medium">Bastón</th>
            <th className="font-medium">Medio</th>
            <th className="font-medium">Hum</th>
            <th className="font-medium">Bat</th>
            <th className="font-medium">Última</th>
          </tr>
        </thead>
        <tbody>
          {pilas.map((p, k) => {
            const l = lecturas[p.id];
            return (
              <tr
                key={p.id}
                onClick={() => onSelect(p.id)}
                className="cursor-pointer border-t border-gray-100 text-right font-mono hover:bg-blue-50"
              >
                <td className="py-2 text-left font-sans">
                  <span className="font-mono text-teal-700">B{k + 1}</span> <span className="font-medium">{p.nombre}</span>
                </td>
                <td>{l.medio.toFixed(1)} °C</td>
                <td>{l.humedad.toFixed(0)} %</td>
                <td>{l.bateriaV.toFixed(2)} V</td>
                <td className={consultando === p.id ? "text-amber-600" : "text-gray-500"}>
                  {consultando === p.id ? "consultando" : fmtHoraMin(l.fecha)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
