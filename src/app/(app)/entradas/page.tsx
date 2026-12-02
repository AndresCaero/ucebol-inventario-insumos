import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { FiltroFechas } from "@/components/filtro-fechas";
import { Cargando, Encabezado, Monto, TablaCaja, Vacio } from "@/components/ui";
import { canOperate, requireStaff } from "@/lib/dal";
import { formatDateBo } from "@/lib/fechas";
import { listPurchases } from "@/lib/queries";
import { rangeFromSearchParams } from "@/lib/rango";

export const metadata: Metadata = { title: "Entradas" };

export default function EntradasPage({ searchParams }: PageProps<"/entradas">) {
  return (
    <>
      <Encabezado titulo="Entradas por compra" descripcion="Cada compra entra a un almacén, lote por lote, con su vencimiento y su costo." />
      <Suspense fallback={<Cargando />}>
        <Contenido searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Contenido({ searchParams }: { searchParams: PageProps<"/entradas">["searchParams"] }) {
  const user = await requireStaff();
  const { desde, hasta, mesActual } = rangeFromSearchParams(await searchParams);
  const compras = await listPurchases(desde, hasta);
  const total = compras.reduce((s, c) => s + c.totalCents, 0);

  return (
    <div className="space-y-4">
      {canOperate(user.role) && (
        <Link href="/entradas/nueva" className="boton boton-acento">
          + Nueva entrada
        </Link>
      )}
      <FiltroFechas ruta="/entradas" desde={desde} hasta={hasta} mesActual={mesActual} />
      {compras.length === 0 ? (
        <Vacio>No hay entradas en este período.</Vacio>
      ) : (
        <TablaCaja etiqueta="Entradas del período">
          <table className="tabla">
            <thead>
              <tr>
                <th>N.º</th>
                <th>Fecha</th>
                <th>Proveedor</th>
                <th>Almacén</th>
                <th>Factura</th>
                <th className="num">Líneas</th>
                <th className="num">Total</th>
              </tr>
            </thead>
            <tbody>
              {compras.map((c) => (
                <tr key={c.id}>
                  <td>
                    <Link href={`/entradas/${c.id}`} className="enlace">
                      E-{c.number}
                    </Link>
                  </td>
                  <td className="cifra">{formatDateBo(c.date)}</td>
                  <td>{c.supplier.name}</td>
                  <td>{c.warehouse.name}</td>
                  <td>{c.invoiceNumber ?? "—"}</td>
                  <td className="num">{c._count.lines}</td>
                  <td className="num">
                    <Monto cents={c.totalCents} />
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={6}>Total del período</td>
                <td className="num">
                  <Monto cents={total} />
                </td>
              </tr>
            </tfoot>
          </table>
        </TablaCaja>
      )}
    </div>
  );
}
