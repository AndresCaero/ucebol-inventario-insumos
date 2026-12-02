import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { SelectorAlmacen } from "@/components/selector-almacen";
import { Cargando, Chip, Encabezado, Monto, TablaCaja, Vacio } from "@/components/ui";
import { Vence } from "@/components/vence";
import { requireStaff } from "@/lib/dal";
import { todayLaPaz } from "@/lib/fechas";
import { stockValueCents } from "@/lib/inventario/rules";
import { CATEGORY_LABEL } from "@/lib/labels";
import { listWarehouses, stockByWarehouse } from "@/lib/queries";

export const metadata: Metadata = { title: "Existencias" };

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default function ExistenciasPage({ searchParams }: PageProps<"/existencias">) {
  return (
    <>
      <Encabezado
        titulo="Existencias"
        descripcion="Lo que hay en cada almacén, lote por lote. Los lotes van en el orden en que salen: primero el que vence antes."
      />
      <Suspense fallback={<Cargando alto="h-96" />}>
        <Contenido searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Contenido({ searchParams }: { searchParams: PageProps<"/existencias">["searchParams"] }) {
  await requireStaff();
  const sp = await searchParams;
  const almacenes = await listWarehouses();
  const pedido = first(sp.almacen);
  const almacen = almacenes.find((a) => a.id === pedido || a.code === pedido) ?? almacenes.find((a) => a.active) ?? almacenes[0];
  if (!almacen) return <Vacio>No hay almacenes registrados.</Vacio>;

  const q = first(sp.q)?.trim().slice(0, 60) || undefined;
  const filas = await stockByWarehouse(almacen.id, q);
  const hoy = todayLaPaz();
  const valorTotal = stockValueCents(filas.flatMap((f) => f.lots.map((l) => ({ quantity: l.quantity, unitCostCents: l.lot.unitCostCents }))));

  return (
    <div className="space-y-4">
      <SelectorAlmacen ruta="/existencias" almacenes={almacenes} actual={almacen.id} extra={q ? { q } : {}} />
      <form method="get" action="/existencias" className="flex flex-wrap items-end gap-2">
        <input type="hidden" name="almacen" value={almacen.id} />
        <label className="min-w-60 flex-1">
          <span className="etiqueta">Buscar insumo</span>
          <input type="search" name="q" defaultValue={q} className="campo" placeholder="Nombre o código" />
        </label>
        <button type="submit" className="boton boton-primario">
          Buscar
        </button>
      </form>

      {filas.length === 0 ? (
        <Vacio>{q ? "Ningún insumo coincide con la búsqueda en este almacén." : `${almacen.name} no tiene existencias.`}</Vacio>
      ) : (
        <TablaCaja etiqueta={`Existencias de ${almacen.name}`}>
          <table className="tabla">
            <thead>
              <tr>
                <th>Insumo</th>
                <th>Lote</th>
                <th>Vence</th>
                <th className="num">Cantidad</th>
                <th className="num">Costo unitario</th>
                <th className="num">Valor</th>
              </tr>
            </thead>
            {filas.map((f) => {
              const total = f.lots.reduce((s, l) => s + l.quantity, 0);
              const valor = stockValueCents(f.lots.map((l) => ({ quantity: l.quantity, unitCostCents: l.lot.unitCostCents })));
              return (
                <tbody key={f.supply.id} className="border-t-2 border-filete">
                  <tr className="bg-banco/60">
                    <td colSpan={3}>
                      <Link href={`/kardex?insumo=${f.supply.id}&almacen=${almacen.id}`} className="enlace">
                        {f.supply.name}
                      </Link>
                      <span className="ml-2 text-xs text-tinta-suave">
                        {f.supply.code} · {CATEGORY_LABEL[f.supply.category]}
                        {f.supply.presentation ? ` · ${f.supply.presentation}` : ""}
                      </span>
                    </td>
                    <td className="num font-semibold">
                      {total} {f.supply.unit}
                    </td>
                    <td />
                    <td className="num font-semibold">
                      <Monto cents={valor} />
                    </td>
                  </tr>
                  {f.lots.map((l) => (
                    <tr key={l.lot.id}>
                      <td className="pl-6 text-sm text-tinta-suave">Lote</td>
                      <td className="font-mono text-sm whitespace-nowrap">{l.lot.lotCode}</td>
                      <td>
                        <Vence expiresAt={l.lot.expiresAt} hoy={hoy} />
                      </td>
                      <td className="num">{l.quantity}</td>
                      <td className="num">
                        <Monto cents={l.lot.unitCostCents} />
                      </td>
                      <td className="num">
                        <Monto cents={stockValueCents([{ quantity: l.quantity, unitCostCents: l.lot.unitCostCents }])} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              );
            })}
            <tfoot>
              <tr>
                <td colSpan={5}>
                  Valor de {almacen.name} {q ? <Chip>solo la búsqueda</Chip> : null}
                </td>
                <td className="num">
                  <Monto cents={valorTotal} />
                </td>
              </tr>
            </tfoot>
          </table>
        </TablaCaja>
      )}
    </div>
  );
}
