import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { FiltroFechas } from "@/components/filtro-fechas";
import { Cargando, Encabezado, TablaCaja, Vacio } from "@/components/ui";
import { canOperate, requireStaff } from "@/lib/dal";
import { formatDateBo } from "@/lib/fechas";
import { REASON_LABEL } from "@/lib/labels";
import { listAdjustments } from "@/lib/queries";
import { rangeFromSearchParams } from "@/lib/rango";

export const metadata: Metadata = { title: "Ajustes" };

export default function AjustesPage({ searchParams }: PageProps<"/ajustes">) {
  return (
    <>
      <Encabezado
        titulo="Ajustes de inventario"
        descripcion="Conteo físico, bajas por vencimiento y mermas. Cada ajuste queda en el kardex con su motivo: nada se borra."
      />
      <Suspense fallback={<Cargando />}>
        <Contenido searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Contenido({ searchParams }: { searchParams: PageProps<"/ajustes">["searchParams"] }) {
  const user = await requireStaff();
  const { desde, hasta, mesActual } = rangeFromSearchParams(await searchParams);
  const ajustes = await listAdjustments(desde, hasta);
  return (
    <div className="space-y-4">
      {canOperate(user.role) && (
        <div className="flex flex-wrap gap-2">
          <Link href="/ajustes/nuevo?motivo=CONTEO" className="boton boton-acento">
            + Conteo físico
          </Link>
          <Link href="/ajustes/nuevo?motivo=VENCIDO" className="boton boton-linea">
            Dar de baja vencidos
          </Link>
          <Link href="/ajustes/nuevo?motivo=MERMA" className="boton boton-linea">
            Registrar merma
          </Link>
        </div>
      )}
      <FiltroFechas ruta="/ajustes" desde={desde} hasta={hasta} mesActual={mesActual} />
      {ajustes.length === 0 ? (
        <Vacio>No hay ajustes en este período.</Vacio>
      ) : (
        <TablaCaja etiqueta="Ajustes">
          <table className="tabla">
            <thead>
              <tr>
                <th>N.º</th>
                <th>Fecha</th>
                <th>Motivo</th>
                <th>Almacén</th>
                <th className="num">Lotes</th>
                <th className="num">Con diferencia</th>
                <th>Registró</th>
              </tr>
            </thead>
            <tbody>
              {ajustes.map((a) => (
                <tr key={a.id}>
                  <td>
                    <Link href={`/ajustes/${a.id}`} className="enlace">
                      A-{a.number}
                    </Link>
                  </td>
                  <td className="cifra">{formatDateBo(a.date)}</td>
                  <td>{REASON_LABEL[a.reason]}</td>
                  <td>{a.warehouse.name}</td>
                  <td className="num">{a.lines.length}</td>
                  <td className="num">{a.lines.filter((l) => l.delta !== 0).length}</td>
                  <td>{a.createdBy.name}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TablaCaja>
      )}
    </div>
  );
}
