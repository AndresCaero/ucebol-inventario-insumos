"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { SelectorInsumo, type InsumoOpcion } from "@/components/selector-insumo";
import { RECIPIENT_LABEL } from "@/lib/labels";
import { consultarFicha, registrarSalida, type AvisoFicha } from "../actions";

type Opcion = { id: string; name: string };
type Linea = { key: number; supplyId: string; cantidad: string };

let nextKey = 1;
const lineaVacia = (): Linea => ({ key: nextKey++, supplyId: "", cantidad: "1" });

export function FormularioSalida({
  almacenes,
  insumos,
  practicas,
  docentes,
  materias,
  disponible,
  hoy,
}: {
  almacenes: Opcion[];
  insumos: InsumoOpcion[];
  practicas: Opcion[];
  docentes: Opcion[];
  materias: Opcion[];
  disponible: Record<string, Record<string, number>>;
  hoy: string;
}) {
  const router = useRouter();
  const [warehouseId, setWarehouseId] = useState(almacenes[0].id);
  const [ficha, setFicha] = useState("");
  const [fechaFicha, setFechaFicha] = useState(hoy);
  const [fecha, setFecha] = useState(hoy);
  const [tipo, setTipo] = useState<"ESTUDIANTE" | "PACIENTE">("ESTUDIANTE");
  const [nombre, setNombre] = useState("");
  const [practiceId, setPracticeId] = useState("");
  const [teacherId, setTeacherId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [notas, setNotas] = useState("");
  const [lineas, setLineas] = useState<Linea[]>(() => [lineaVacia()]);
  const [aviso, setAviso] = useState<AvisoFicha | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [repetida, setRepetida] = useState<{ id: string; number: number } | null>(null);
  const [pending, startTransition] = useTransition();

  const hay = disponible[warehouseId] ?? {};
  const porId = new Map(insumos.map((i) => [i.id, i]));
  const update = (key: number, patch: Partial<Linea>) => setLineas((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));

  function revisarFicha(almacen = warehouseId, numero = ficha) {
    if (!numero.trim()) return setAviso(null);
    startTransition(async () => {
      const r = await consultarFicha(almacen, numero);
      setAviso(r.ok ? r.data : null);
    });
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setRepetida(null);
    startTransition(async () => {
      const res = await registrarSalida({
        warehouseId,
        ficha,
        fechaFicha,
        fecha,
        tipo,
        nombre,
        practiceId,
        teacherId,
        subjectId,
        notas,
        lineas: lineas.map((l) => ({ supplyId: l.supplyId, cantidad: l.cantidad })),
      });
      if (!res.ok) {
        setError(res.error);
        if (res.repetida) setRepetida(res.repetida);
        return;
      }
      router.push(`/salidas/${res.data.id}?nueva=1`);
    });
  }

  const bloqueada = !!aviso?.repetida;

  return (
    <form onSubmit={onSubmit} className="space-y-6" noValidate>
      <section className="caja grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4" aria-labelledby="datos-ficha">
        <h2 id="datos-ficha" className="font-semibold sm:col-span-2 lg:col-span-4">
          Ficha de caja
        </h2>
        <label className="block">
          <span className="etiqueta">Almacén que entrega</span>
          <select
            className="campo"
            value={warehouseId}
            onChange={(e) => {
              setWarehouseId(e.target.value);
              revisarFicha(e.target.value);
            }}
          >
            {almacenes.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="etiqueta">N.º de ficha</span>
          <input
            className="campo cifra"
            value={ficha}
            maxLength={30}
            autoComplete="off"
            aria-invalid={bloqueada}
            aria-describedby="aviso-ficha"
            onChange={(e) => {
              setFicha(e.target.value);
              setAviso(null);
            }}
            onBlur={() => revisarFicha()}
            required
          />
        </label>
        <label className="block">
          <span className="etiqueta">Fecha de la ficha</span>
          <input type="date" className="campo" value={fechaFicha} max={fecha} onChange={(e) => setFechaFicha(e.target.value)} required />
        </label>
        <label className="block">
          <span className="etiqueta">Fecha de entrega</span>
          <input type="date" className="campo" value={fecha} max={hoy} onChange={(e) => setFecha(e.target.value)} required />
        </label>

        <div id="aviso-ficha" aria-live="polite" className="sm:col-span-2 lg:col-span-4">
          {aviso?.repetida && (
            <p role="alert" className="sacude rounded-md bg-alerta-claro px-3 py-2 text-sm text-alerta">
              La ficha {aviso.ficha} ya se entregó en este almacén:{" "}
              <Link href={`/salidas/${aviso.repetida.id}`} className="font-semibold underline">
                salida S-{aviso.repetida.number} del {aviso.repetida.fecha}
              </Link>
              . No se puede entregar dos veces.
            </p>
          )}
          {aviso && aviso.otros.length > 0 && (
            <p className="aviso-entra mt-2 rounded-md bg-aviso-claro px-3 py-2 text-sm text-aviso">
              Ojo: esta ficha también figura en{" "}
              {aviso.otros.map((o, i) => (
                <span key={o.id}>
                  {i > 0 && ", "}
                  <Link href={`/salidas/${o.id}`} className="font-semibold underline">
                    {o.almacen} (S-{o.number}, {o.fecha})
                  </Link>
                </span>
              ))}
              . Entregue solo lo que corresponde a este almacén.
            </p>
          )}
        </div>

        <fieldset className="sm:col-span-2 lg:col-span-1">
          <legend className="etiqueta">La ficha es de</legend>
          <div className="flex gap-2">
            {(["ESTUDIANTE", "PACIENTE"] as const).map((t) => (
              <label
                key={t}
                className={`boton min-h-11 flex-1 px-3 text-sm has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-acento ${tipo === t ? "boton-primario" : "boton-linea"}`}
              >
                <input type="radio" name="tipo" value={t} checked={tipo === t} onChange={() => setTipo(t)} className="sr-only" />
                {RECIPIENT_LABEL[t]}
              </label>
            ))}
          </div>
        </fieldset>
        <label className="block sm:col-span-2 lg:col-span-3">
          <span className="etiqueta">Nombre del {tipo === "ESTUDIANTE" ? "estudiante" : "paciente"} (como figura en la ficha)</span>
          <input className="campo" value={nombre} maxLength={120} onChange={(e) => setNombre(e.target.value)} required />
        </label>
        <Selector etiqueta="Práctica o servicio" valor={practiceId} onChange={setPracticeId} opciones={practicas} />
        <Selector etiqueta="Docente" valor={teacherId} onChange={setTeacherId} opciones={docentes} />
        <Selector etiqueta="Materia" valor={subjectId} onChange={setSubjectId} opciones={materias} />
      </section>

      <section className="space-y-3" aria-labelledby="lineas-salida">
        <h2 id="lineas-salida" className="font-semibold">
          Insumos que figuran en la ficha
        </h2>
        {lineas.map((l, i) => {
          const disponibleLinea = l.supplyId ? (hay[l.supplyId] ?? 0) : null;
          const pedida = Number(l.cantidad);
          const noAlcanza = disponibleLinea !== null && Number.isFinite(pedida) && pedida > disponibleLinea;
          return (
            <fieldset key={l.key} className="linea-nueva caja grid gap-4 p-4 sm:grid-cols-[3fr_1fr_auto] sm:items-end">
              <legend className="sr-only">Insumo {i + 1}</legend>
              <SelectorInsumo
                insumos={insumos}
                value={l.supplyId}
                onChange={(id) => update(l.key, { supplyId: id })}
                extra={(id) => `hay ${hay[id] ?? 0}`}
              />
              <label className="block">
                <span className="etiqueta">Cantidad{l.supplyId ? ` (${porId.get(l.supplyId)?.unit})` : ""}</span>
                <input
                  className="campo cifra"
                  inputMode="numeric"
                  value={l.cantidad}
                  aria-invalid={noAlcanza}
                  onChange={(e) => update(l.key, { cantidad: e.target.value })}
                  required
                />
              </label>
              <button
                type="button"
                className="boton boton-linea min-h-11 px-3 text-sm"
                onClick={() => setLineas((ls) => ls.filter((x) => x.key !== l.key))}
                disabled={lineas.length === 1}
              >
                Quitar
              </button>
              {noAlcanza && (
                <p className="text-sm text-alerta sm:col-span-3">
                  Solo hay {disponibleLinea} sin vencer en este almacén.
                </p>
              )}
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

      {error && (
        <p role="alert" className={`${repetida ? "sacude" : "aviso-entra"} rounded-md bg-alerta-claro px-3 py-2 text-alerta`}>
          {error}{" "}
          {repetida && (
            <Link href={`/salidas/${repetida.id}`} className="font-semibold underline">
              Ver S-{repetida.number}
            </Link>
          )}
        </p>
      )}
      <button type="submit" className="boton boton-acento w-full sm:w-auto" disabled={pending || bloqueada}>
        {pending ? "Guardando…" : "Registrar salida"}
      </button>
    </form>
  );
}

function Selector({ etiqueta, valor, onChange, opciones }: { etiqueta: string; valor: string; onChange: (v: string) => void; opciones: Opcion[] }) {
  return (
    <label className="block">
      <span className="etiqueta">{etiqueta} (opcional)</span>
      <select className="campo" value={valor} onChange={(e) => onChange(e.target.value)}>
        <option value="">—</option>
        {opciones.map((o) => (
          <option key={o.id} value={o.id}>
            {o.name}
          </option>
        ))}
      </select>
    </label>
  );
}
