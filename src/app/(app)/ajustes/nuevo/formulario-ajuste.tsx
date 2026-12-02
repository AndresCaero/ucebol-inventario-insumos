"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { registrarAjuste } from "../actions";

type Lote = {
  lotId: string;
  lotCode: string;
  expiresAt: string | null;
  expired: boolean;
  supplyName: string;
  supplyCode: string;
  unit: string;
  quantity: number;
};

const fecha = (iso: string) => {
  const d = new Date(new Date(iso).getTime() - 4 * 60 * 60 * 1000);
  return `${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")}/${d.getUTCFullYear()}`;
};

export function FormularioAjuste({
  almacenId,
  motivo,
  lotes,
  hoy,
}: {
  almacenId: string;
  motivo: "CONTEO" | "VENCIDO" | "MERMA" | "OTRO";
  lotes: Lote[];
  hoy: string;
}) {
  const router = useRouter();
  // En una baja por vencimiento, todo queda en 0; en los demás, se parte de lo que dice el sistema.
  const [contado, setContado] = useState<Record<string, string>>(() =>
    Object.fromEntries(lotes.map((l) => [l.lotId, motivo === "VENCIDO" ? "0" : String(l.quantity)])),
  );
  const [notas, setNotas] = useState("");
  const [dia, setDia] = useState(hoy);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const diferencia = (l: Lote) => {
    const n = Number(contado[l.lotId]);
    return Number.isInteger(n) && n >= 0 ? n - l.quantity : null;
  };
  const cambian = lotes.filter((l) => diferencia(l) !== 0).length;

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    // En un conteo se manda todo (deja constancia); en los demás, solo lo que cambia.
    const elegidos = motivo === "CONTEO" ? lotes : lotes.filter((l) => diferencia(l) !== 0);
    startTransition(async () => {
      const res = await registrarAjuste({
        warehouseId: almacenId,
        motivo,
        fecha: dia,
        notas,
        lineas: elegidos.map((l) => ({ lotId: l.lotId, contado: contado[l.lotId], sistema: l.quantity })),
      });
      if (!res.ok) return setError(res.error);
      router.push(`/ajustes/${res.data.id}`);
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <div className="caja overflow-x-auto" role="region" aria-label="Lotes del ajuste" tabIndex={0}>
        <table className="tabla">
          <thead>
            <tr>
              <th>Insumo</th>
              <th>Lote</th>
              <th>Vence</th>
              <th className="num">Sistema</th>
              <th className="num">{motivo === "CONTEO" ? "Contado" : "Queda"}</th>
              <th className="num">Diferencia</th>
            </tr>
          </thead>
          <tbody>
            {lotes.map((l) => {
              const dif = diferencia(l);
              return (
                <tr key={l.lotId}>
                  <td>
                    {l.supplyName}
                    <span className="block text-xs text-tinta-suave">{l.supplyCode}</span>
                  </td>
                  <td className="font-mono text-sm whitespace-nowrap">{l.lotCode}</td>
                  <td className={l.expired ? "font-semibold text-alerta" : "cifra"}>
                    {l.expiresAt ? `${fecha(l.expiresAt)}${l.expired ? " · vencido" : ""}` : "No vence"}
                  </td>
                  <td className="num">
                    {l.quantity} {l.unit}
                  </td>
                  <td className="num">
                    <input
                      aria-label={`${motivo === "CONTEO" ? "Contado" : "Queda"} de ${l.supplyName}, lote ${l.lotCode}`}
                      className="campo cifra ml-auto w-24 text-right"
                      inputMode="numeric"
                      value={contado[l.lotId]}
                      aria-invalid={dif === null}
                      onChange={(e) => setContado((c) => ({ ...c, [l.lotId]: e.target.value }))}
                    />
                  </td>
                  <td className={`num font-semibold ${dif === null ? "" : dif < 0 ? "text-alerta" : dif > 0 ? "text-ok" : "text-tinta-suave"}`}>
                    {dif === null ? "?" : dif > 0 ? `+${dif}` : dif}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="grid gap-4 sm:grid-cols-[1fr_3fr]">
        <label className="block">
          <span className="etiqueta">Fecha</span>
          <input type="date" className="campo" value={dia} max={hoy} onChange={(e) => setDia(e.target.value)} />
        </label>
        <label className="block">
          <span className="etiqueta">Notas{motivo === "CONTEO" ? " (opcional)" : " (obligatorio: qué pasó)"}</span>
          <input className="campo" value={notas} maxLength={500} onChange={(e) => setNotas(e.target.value)} />
        </label>
      </div>

      <p className="text-sm text-tinta-suave" aria-live="polite">
        {cambian === 0 ? "Ningún lote cambia." : `${cambian} ${cambian === 1 ? "lote cambia" : "lotes cambian"}.`}
        {motivo === "CONTEO" && " El conteo se guarda completo aunque no haya diferencias."}
      </p>
      {error && (
        <p role="alert" className="aviso-entra rounded-md bg-alerta-claro px-3 py-2 text-alerta">
          {error}
        </p>
      )}
      <button type="submit" className="boton boton-acento w-full sm:w-auto" disabled={pending || (motivo !== "CONTEO" && cambian === 0)}>
        {pending ? "Guardando…" : motivo === "CONTEO" ? "Registrar conteo" : "Registrar ajuste"}
      </button>
    </form>
  );
}
