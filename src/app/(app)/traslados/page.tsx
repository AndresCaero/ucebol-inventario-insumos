import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { FiltroFechas } from "@/components/filtro-fechas";
import { Cargando, Encabezado, TablaCaja, Vacio } from "@/components/ui";
import { canOperate, requireStaff } from "@/lib/dal";
import { formatDateBo } from "@/lib/fechas";
import { listTransfers } from "@/lib/queries";
import { rangeFromSearchParams } from "@/lib/rango";

export const metadata: Metadata = { title: "Traslados" };

export default function TrasladosPage({ searchParams }: PageProps<"/traslados">) {
  return (
    <>
      <Encabezado
        titulo="Traslados entre almacenes"
        descripcion="Pase insumos de un almacén a otro: salen primero los lotes que vencen antes y llegan con el mismo lote y costo."
      />
      <Suspense fallback={<Cargando />}>
        <Contenido searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Contenido({ searchParams }: { searchParams: PageProps<"/traslados">["searchParams"] }) {
  const user = await requireStaff();
  const { desde, hasta, mesActual } = rangeFromSearchParams(await searchParams);
  const traslados = await listTransfers(desde, hasta);
  return (
    <div className="space-y-4">
      {canOperate(user.role) && (
        <Link href="/traslados/nuevo" className="boton boton-acento">
          + Nuevo traslado
        </Link>
      )}
      <FiltroFechas ruta="/traslados" desde={desde} hasta={hasta} mesActual={mesActual} />
      {traslados.length === 0 ? (
        <Vacio>No hay traslados en este período.</Vacio>
      ) : (
        <TablaCaja etiqueta="Traslados">
          <table className="tabla">
            <thead>
              <tr>
                <th>N.º</th>
                <th>Fecha</th>
                <th>Desde</th>
                <th>Hacia</th>
                <th className="num">Insumos</th>
              </tr>
            </thead>
            <tbody>
              {traslados.map((t) => (
                <tr key={t.id}>
                  <td>
                    <Link href={`/traslados/${t.id}`} className="enlace">
                      T-{t.number}
                    </Link>
                  </td>
                  <td className="cifra">{formatDateBo(t.date)}</td>
                  <td>{t.fromWarehouse.name}</td>
                  <td>{t.toWarehouse.name}</td>
                  <td className="num">{t._count.lines}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TablaCaja>
      )}
    </div>
  );
}
