import type { Metadata } from "next";
import SistemaOperacion from "@/components/sistema/SistemaOperacion";

export const metadata: Metadata = {
  title: "Sistema en operación — Monitoreo de Compost Agrosavia",
  description: "Esquema del sistema de sensores de las pilas de compost y lecturas bajo demanda",
};

export default function SistemaPage() {
  return <SistemaOperacion />;
}
