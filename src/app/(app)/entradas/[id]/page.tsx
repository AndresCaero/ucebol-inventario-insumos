import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Cargando, Dato, Encabezado, Monto, TablaCaja, Volver } from "@/components/ui";
import { Vence } from "@/components/vence";
import { requireStaff } from "@/lib/dal";
import { formatDateBo, todayLaPaz } from "@/lib/fechas";
import { purchaseDetail } from "@/lib/queries";

export const metadata: Metadata = { title: "Entrada" };

export default function EntradaPage({ params }: PageProps<"/entradas/[id]">) {
  return (
    <>
      <Volver href="/entradas">Entradas</Volver>
      <Suspense fallback={<Cargando alto="h-96" />}>
        <Contenido params={params} />
      </Suspense>
    </>
  );
}

async function Contenido({ params }: { params: PageProps<"/entradas/[id]">["params"] }) {
  await requireStaff();
  const { id } = await params;
  const c = await purchaseDetail(id);
  if (!c) notFound();
  const hoy = todayLaPaz();

  return (
    <>
      <Encabezado titulo={`Entrada E-${c.number}`} descripcion={`${c.supplier.name} → ${c.warehouse.name}`} />
      <div className="space-y-6">
        <dl className="caja grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4">
          <Dato rotulo="Fecha de compra">
            <span className="cifra">{formatDateBo(c.date)}</span>
          </Dato>
          <Dato rotulo="Almacén">{c.warehouse.name}</Dato>
          <Dato rotulo="Factura o nota">{c.invoiceNumber ?? "—"}</Dato>
          <Dato rotulo="Registró">{c.createdBy.name}</Dato>
          {c.notes && (
            <div className="sm:col-span-2 lg:col-span-4">
              <Dato rotulo="Notas">{c.notes}</Dato>
            </div>
          )}
        </dl>

        <TablaCaja etiqueta="Lotes de la entrada">
          <table className="tabla">
            <thead>
              <tr>
                <th>Insumo</th>
                <th>Lote</th>
                <th>Vence</th>
                <th className="num">Cantidad</th>
                <th className="num">Costo unitario</th>
                <th className="num">Subtotal</th>
              </tr>
            </thead>
            <tbody>
              {c.lines.map((l) => (
                <tr key={l.id}>
                  <td>
                    <Link href={`/kardex?insumo=${l.supplyId}&almacen=${c.warehouseId}`} className="enlace">
                      {l.supply.name}
                    </Link>
                    <span className="block text-xs text-tinta-suave">{l.supply.code}</span>
                  </td>
                  <td className="font-mono text-sm whitespace-nowrap">{l.lot.lotCode}</td>
                  <td>
                    <Vence expiresAt={l.lot.expiresAt} hoy={hoy} />
                  </td>
                  <td className="num">
                    {l.quantity} {l.supply.unit}
                  </td>
                  <td className="num">
                    <Monto cents={l.unitCostCents} />
                  </td>
                  <td className="num">
                    <Monto cents={l.subtotalCents} />
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={5}>Total</td>
                <td className="num">
                  <Monto cents={c.totalCents} />
                </td>
              </tr>
            </tfoot>
          </table>
        </TablaCaja>
        <p className="text-sm text-tinta-suave">
          Una entrada no se borra ni se edita: el kardex es inmutable. Si hubo un error, corríjalo con un ajuste en{" "}
          <Link href="/ajustes" className="enlace">
            Ajustes
          </Link>
          .
        </p>
      </div>
    </>
  );
}
