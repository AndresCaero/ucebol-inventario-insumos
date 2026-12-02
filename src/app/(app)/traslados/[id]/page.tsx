import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Cargando, Dato, Encabezado, TablaCaja, Volver } from "@/components/ui";
import { Vence } from "@/components/vence";
import { requireStaff } from "@/lib/dal";
import { formatDateBo, todayLaPaz } from "@/lib/fechas";
import { transferDetail } from "@/lib/queries";

export const metadata: Metadata = { title: "Traslado" };

export default function TrasladoPage({ params }: PageProps<"/traslados/[id]">) {
  return (
    <>
      <Volver href="/traslados">Traslados</Volver>
      <Suspense fallback={<Cargando alto="h-96" />}>
        <Contenido params={params} />
      </Suspense>
    </>
  );
}

async function Contenido({ params }: { params: PageProps<"/traslados/[id]">["params"] }) {
  await requireStaff();
  const { id } = await params;
  const t = await transferDetail(id);
  if (!t) notFound();
  const hoy = todayLaPaz();
  return (
    <>
      <Encabezado titulo={`Traslado T-${t.number}`} descripcion={`${t.fromWarehouse.name} → ${t.toWarehouse.name}`} />
      <div className="space-y-6">
        <dl className="caja grid gap-4 p-5 sm:grid-cols-3">
          <Dato rotulo="Fecha">
            <span className="cifra">{formatDateBo(t.date)}</span>
          </Dato>
          <Dato rotulo="Registró">{t.createdBy.name}</Dato>
          <Dato rotulo="Notas">{t.notes ?? "—"}</Dato>
        </dl>
        <TablaCaja etiqueta="Lotes trasladados">
          <table className="tabla">
            <thead>
              <tr>
                <th>Insumo</th>
                <th>Lote</th>
                <th>Vence</th>
                <th className="num">Cantidad</th>
              </tr>
            </thead>
            <tbody>
              {t.movements.map((m) => {
                const linea = t.lines.find((l) => l.supplyId === m.supplyId);
                return (
                  <tr key={m.id}>
                    <td>
                      <Link href={`/kardex?insumo=${m.supplyId}`} className="enlace">
                        {linea?.supply.name}
                      </Link>
                    </td>
                    <td className="font-mono text-sm whitespace-nowrap">{m.lot.lotCode}</td>
                    <td>
                      <Vence expiresAt={m.lot.expiresAt} hoy={hoy} />
                    </td>
                    <td className="num">
                      {-m.quantity} {linea?.supply.unit}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </TablaCaja>
      </div>
    </>
  );
}
