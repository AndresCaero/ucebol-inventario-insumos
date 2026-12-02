import { Chip, type Tono } from "@/components/ui";
import { formatDateBo } from "@/lib/fechas";
import { daysUntil, expiryBucket, type ExpiryBucket } from "@/lib/inventario/vencimiento";

const TONO: Record<ExpiryBucket, Tono> = {
  VENCIDO: "alerta",
  "30": "alerta",
  "60": "aviso",
  "90": "aviso",
  OK: "neutro",
  SIN: "neutro",
};

/** Fecha de vencimiento con un rótulo de alerta (vencido, vence en N días). */
export function Vence({ expiresAt, hoy }: { expiresAt: Date | null; hoy: string }) {
  if (!expiresAt) return <span className="text-tinta-suave">No vence</span>;
  const bucket = expiryBucket(expiresAt, hoy);
  const dias = daysUntil(expiresAt, hoy);
  const texto =
    bucket === "VENCIDO" ? "Vencido" : dias === 0 ? "Vence hoy" : bucket === "OK" ? null : `${dias} ${dias === 1 ? "día" : "días"}`;
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <span className="cifra">{formatDateBo(expiresAt)}</span>
      {texto && <Chip tono={TONO[bucket]}>{texto}</Chip>}
    </span>
  );
}
