"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { SelectorInsumo, type InsumoOpcion } from "@/components/selector-insumo";
import { registrarTraslado } from "../actions";

type Linea = { key: number; supplyId: string; cantidad: string };
let nextKey = 1;
const lineaVacia = (): Linea => ({ key: nextKey++, supplyId: "", cantidad: "1" });

export function FormularioTraslado({
  almacenes,
  insumos,
  disponible,
  hoy,
}: {
  almacenes: { id: string; name: string }[];
  insumos: InsumoOpcion[];
  disponible: Record<string, Record<string, number>>;
  hoy: string;
}) {
  const router = useRouter();
  const [from, setFrom] = useState(almacenes[0].id);
  const [to, setTo] = useState(almacenes[1].id);
  const [fecha, setFecha] = useState(hoy);
  const [notas, setNotas] = useState("");
  const [lineas, setLineas] = useState<Linea[]>(() => [lineaVacia()]);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const hay = disponible[from] ?? {};
  const update = (key: number, patch: Partial<Linea>) => setLineas((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await registrarTraslado({
        fromWarehouseId: from,
        toWarehouseId: to,
        fecha,
        notas,
        lineas: lineas.map((l) => ({ supplyId: l.supplyId, cantidad: l.cantidad })),
      });
      if (!res.ok) return setError(res.error);
      router.push(`/traslados/${res.data.id}`);
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-6" noValidate>
      <section className="caja grid gap-4 p-5 sm:grid-cols-3" aria-label="Datos del traslado">
        <label className="block">
          <span className="etiqueta">Sale de</span>
          <select className="campo" value={from} onChange={(e) => setFrom(e.target.value)}>
            {almacenes.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="etiqueta">Llega a</span>
          <select className="campo" value={to} onChange={(e) => setTo(e.target.value)} aria-invalid={from === to}>
            {almacenes.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="etiqueta">Fecha</span>
          <input type="date" className="campo" value={fecha} max={hoy} onChange={(e) => setFecha(e.target.value)} />
        </label>
        {from === to && <p className="text-sm text-alerta sm:col-span-3">El destino debe ser distinto del origen.</p>}
      </section>

      <section className="space-y-3" aria-labelledby="lineas-traslado">
        <h2 id="lineas-traslado" className="font-semibold">
          Qué se traslada
        </h2>
        {lineas.map((l, i) => (
          <fieldset key={l.key} className="linea-nueva caja grid gap-4 p-4 sm:grid-cols-[3fr_1fr_auto] sm:items-end">
            <legend className="sr-only">Insumo {i + 1}</legend>
            <SelectorInsumo insumos={insumos} value={l.supplyId} onChange={(id) => update(l.key, { supplyId: id })} extra={(id) => `hay ${hay[id] ?? 0}`} />
            <label className="block">
              <span className="etiqueta">Cantidad</span>
              <input className="campo cifra" inputMode="numeric" value={l.cantidad} onChange={(e) => update(l.key, { cantidad: e.target.value })} />
            </label>
            <button
              type="button"
              className="boton boton-linea min-h-11 px-3 text-sm"
              onClick={() => setLineas((ls) => ls.filter((x) => x.key !== l.key))}
              disabled={lineas.length === 1}
            >
              Quitar
            </button>
          </fieldset>
        ))}
        <button type="button" className="boton boton-linea" onClick={() => setLineas((ls) => [...ls, lineaVacia()])}>
          + Otro insumo
        </button>
      </section>

      <label className="block">
        <span className="etiqueta">Notas (opcional)</span>
        <textarea className="campo" rows={2} maxLength={500} value={notas} onChange={(e) => setNotas(e.target.value)} />
      </label>
      {error && (
        <p role="alert" className="aviso-entra rounded-md bg-alerta-claro px-3 py-2 text-alerta">
          {error}
        </p>
      )}
      <button type="submit" className="boton boton-acento w-full sm:w-auto" disabled={pending || from === to}>
        {pending ? "Guardando…" : "Registrar traslado"}
      </button>
    </form>
  );
}
