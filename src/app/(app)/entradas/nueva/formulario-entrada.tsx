"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { SelectorInsumo, type InsumoOpcion } from "@/components/selector-insumo";
import { formatBs, parseAmountToCents } from "@/lib/money";
import { registrarEntrada } from "../actions";

type Linea = { key: number; supplyId: string; lote: string; vence: string; cantidad: string; costo: string };

let nextKey = 1;
const lineaVacia = (): Linea => ({ key: nextKey++, supplyId: "", lote: "", vence: "", cantidad: "", costo: "" });

/** Subtotal en centavos, o null si falta algo o no es válido. */
function subtotal(l: Linea): number | null {
  const q = Number(l.cantidad);
  if (!Number.isSafeInteger(q) || q <= 0) return null;
  try {
    return q * parseAmountToCents(l.costo);
  } catch {
    return null;
  }
}

export function FormularioEntrada({
  almacenes,
  proveedores,
  insumos,
  hoy,
}: {
  almacenes: { id: string; name: string }[];
  proveedores: { id: string; name: string }[];
  insumos: InsumoOpcion[];
  hoy: string;
}) {
  const router = useRouter();
  const [warehouseId, setWarehouseId] = useState(almacenes[0]?.id ?? "");
  const [supplierId, setSupplierId] = useState("");
  const [fecha, setFecha] = useState(hoy);
  const [factura, setFactura] = useState("");
  const [notas, setNotas] = useState("");
  const [lineas, setLineas] = useState<Linea[]>(() => [lineaVacia()]);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const porId = new Map(insumos.map((i) => [i.id, i]));
  const subtotales = lineas.map(subtotal);
  const total = subtotales.reduce<number>((a, s) => a + (s ?? 0), 0);
  const incompleto = subtotales.some((s) => s === null);

  const update = (key: number, patch: Partial<Linea>) => setLineas((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await registrarEntrada({
        warehouseId,
        supplierId,
        fecha,
        factura,
        notas,
        lineas: lineas.map((l) => ({
          supplyId: l.supplyId,
          lote: l.lote,
          vence: porId.get(l.supplyId)?.tracksExpiry ? l.vence : "",
          cantidad: l.cantidad,
          costo: l.costo,
        })),
      });
      if (!res.ok) return setError(res.error);
      router.push(`/entradas/${res.data.id}`);
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-6" noValidate>
      <section className="caja grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4" aria-labelledby="datos-entrada">
        <h2 id="datos-entrada" className="font-semibold sm:col-span-2 lg:col-span-4">
          Datos de la compra
        </h2>
        <label className="block">
          <span className="etiqueta">Almacén donde entra</span>
          <select className="campo" value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)} required>
            {almacenes.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="etiqueta">Proveedor</span>
          <select className="campo" value={supplierId} onChange={(e) => setSupplierId(e.target.value)} required>
            <option value="">Elija el proveedor…</option>
            {proveedores.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="etiqueta">Fecha de compra</span>
          <input type="date" className="campo" value={fecha} max={hoy} onChange={(e) => setFecha(e.target.value)} required />
        </label>
        <label className="block">
          <span className="etiqueta">Factura o nota (opcional)</span>
          <input className="campo" value={factura} maxLength={40} onChange={(e) => setFactura(e.target.value)} />
        </label>
      </section>

      <section className="space-y-3" aria-labelledby="lineas-entrada">
        <h2 id="lineas-entrada" className="font-semibold">
          Qué llegó
        </h2>
        {lineas.map((l, i) => {
          const insumo = porId.get(l.supplyId);
          const vence = insumo?.tracksExpiry ?? true;
          return (
            <fieldset key={l.key} className="linea-nueva caja grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-[2.2fr_1fr_1fr_0.8fr_1fr_auto] lg:items-end">
              <legend className="sr-only">Línea {i + 1}</legend>
              <SelectorInsumo insumos={insumos} value={l.supplyId} onChange={(id) => update(l.key, { supplyId: id })} />
              <label className="block">
                <span className="etiqueta">Lote</span>
                <input className="campo" value={l.lote} maxLength={40} placeholder="S/L" onChange={(e) => update(l.key, { lote: e.target.value })} />
              </label>
              <label className="block">
                <span className="etiqueta">{vence ? "Vence" : "No vence"}</span>
                <input
                  type="date"
                  className="campo"
                  value={vence ? l.vence : ""}
                  min={fecha}
                  disabled={!vence}
                  onChange={(e) => update(l.key, { vence: e.target.value })}
                  required={vence}
                />
              </label>
              <label className="block">
                <span className="etiqueta">Cantidad{insumo ? ` (${insumo.unit})` : ""}</span>
                <input className="campo cifra" inputMode="numeric" value={l.cantidad} onChange={(e) => update(l.key, { cantidad: e.target.value })} required />
              </label>
              <label className="block">
                <span className="etiqueta">Costo unitario (Bs)</span>
                <input className="campo cifra" inputMode="decimal" value={l.costo} placeholder="0,00" onChange={(e) => update(l.key, { costo: e.target.value })} required />
              </label>
              <div className="flex items-center justify-between gap-3 sm:col-span-2 lg:col-span-1 lg:flex-col lg:items-end">
                <span className="cifra text-sm text-tinta-suave" aria-live="polite">
                  {subtotales[i] !== null ? formatBs(subtotales[i]!) : "—"}
                </span>
                <button
                  type="button"
                  className="boton boton-linea min-h-9 px-3 text-sm"
                  onClick={() => setLineas((ls) => ls.filter((x) => x.key !== l.key))}
                  disabled={lineas.length === 1}
                >
                  Quitar
                </button>
              </div>
            </fieldset>
          );
        })}
        <button type="button" className="boton boton-linea" onClick={() => setLineas((ls) => [...ls, lineaVacia()])}>
          + Otro insumo
        </button>
      </section>

      <label className="block">
        <span className="etiqueta">Notas (opcional)</span>
        <textarea className="campo" rows={2} maxLength={500} value={notas} onChange={(e) => setNotas(e.target.value)} />
      </label>

      <div className="caja flex flex-wrap items-baseline justify-between gap-2 p-4">
        <span className="font-semibold">Total de la compra</span>
        <span className="cifra text-xl font-semibold">{incompleto ? "Complete cantidades y costos" : formatBs(total)}</span>
      </div>

      {error && (
        <p role="alert" className="aviso-entra rounded-md bg-alerta-claro px-3 py-2 text-alerta">
          {error}
        </p>
      )}
      <button type="submit" className="boton boton-acento w-full sm:w-auto" disabled={pending}>
        {pending ? "Guardando…" : "Registrar entrada"}
      </button>
    </form>
  );
}
