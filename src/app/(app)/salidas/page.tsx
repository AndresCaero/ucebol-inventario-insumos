import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { FiltroFechas } from "@/components/filtro-fechas";
import { Cargando, Encabezado, Monto, TablaCaja, Vacio } from "@/components/ui";
import { canOperate, requireStaff } from "@/lib/dal";
import { formatDateBo } from "@/lib/fechas";
import { normalizeTicket } from "@/lib/inventario/rules";
import { RECIPIENT_LABEL } from "@/lib/labels";
import { listDispatches, listWarehouses } from "@/lib/queries";
import { rangeFromSearchParams } from "@/lib/rango";

export const metadata: Metadata = { title: "Salidas" };

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default function SalidasPage({ searchParams }: PageProps<"/salidas">) {
  return (
    <>
      <Encabezado titulo="Salidas por ficha" descripcion="Entregas según la ficha pagada en caja. Cada ficha se entrega una sola vez por almacén." />
      <Suspense fallback={<Cargando />}>
        <Contenido searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Contenido({ searchParams }: { searchParams: PageProps<"/salidas">["searchParams"] }) {
  const user = await requireStaff();
  const sp = await searchParams;
  const { desde, hasta, mesActual } = rangeFromSearchParams(sp);
  const almacenes = await listWarehouses();
  const almacen = almacenes.find((a) => a.id === first(sp.almacen));
  const fichaTexto = first(sp.ficha)?.trim() ?? "";
  // La misma normalización que al guardar: "0045" encuentra la ficha 45.
  let ficha: string | undefined;
  try {
    ficha = fichaTexto ? normalizeTicket(fichaTexto) : undefined;
  } catch {
    ficha = fichaTexto.replace(/\s+/g, "").toUpperCase().slice(0, 30) || undefined;
  }
  const salidas = await listDispatches({ desde, hasta, warehouseId: almacen?.id, ticket: ficha });

  return (
    <div className="space-y-4">
      {canOperate(user.role) && (
        <Link href="/salidas/nueva" className="boton boton-acento">
          + Nueva salida
        </Link>
      )}
      <form method="get" action="/salidas" className="caja flex flex-wrap items-end gap-3 p-4">
        <label className="min-w-40 flex-1">
          <span className="etiqueta">Buscar ficha</span>
          <input type="search" name="ficha" defaultValue={ficha} className="campo cifra" placeholder="N.º de ficha" />
        </label>
        <label className="min-w-40 flex-1">
          <span className="etiqueta">Almacén</span>
          <select name="almacen" defaultValue={almacen?.id ?? ""} className="campo">
            <option value="">Todos</option>
            {almacenes.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </label>
        <input type="hidden" name="desde" value={desde} />
        <input type="hidden" name="hasta" value={hasta} />
        <button type="submit" className="boton boton-primario">
          Buscar
        </button>
      </form>
      {!ficha && <FiltroFechas ruta="/salidas" desde={desde} hasta={hasta} mesActual={mesActual} />}
      {ficha && (
        <p className="text-sm text-tinta-suave">
          Fichas que contienen «{ficha}» en cualquier fecha.{" "}
          <Link href="/salidas" className="enlace">
            Quitar búsqueda
          </Link>
        </p>
      )}

      {salidas.length === 0 ? (
        <Vacio>No hay salidas con ese filtro.</Vacio>
      ) : (
        <TablaCaja etiqueta="Salidas">
          <table className="tabla">
            <thead>
              <tr>
                <th>N.º</th>
                <th>Entrega</th>
                <th>Ficha</th>
                <th>Almacén</th>
                <th>Para</th>
                <th>Práctica</th>
                <th className="num">Insumos</th>
                <th className="num">Valor</th>
              </tr>
            </thead>
            <tbody>
              {salidas.map((s) => (
                <tr key={s.id}>
                  <td>
                    <Link href={`/salidas/${s.id}`} className="enlace">
                      S-{s.number}
                    </Link>
                  </td>
                  <td className="cifra">{formatDateBo(s.date)}</td>
                  <td className="cifra font-semibold">{s.ticketNumber}</td>
                  <td>{s.warehouse.name}</td>
                  <td>
                    {s.recipientName}
                    <span className="block text-xs text-tinta-suave">{RECIPIENT_LABEL[s.recipientType]}</span>
                  </td>
                  <td>{s.practice?.name ?? "—"}</td>
                  <td className="num">{s._count.lines}</td>
                  <td className="num">
                    <Monto cents={s.totalCostCents} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TablaCaja>
      )}
    </div>
  );
}
