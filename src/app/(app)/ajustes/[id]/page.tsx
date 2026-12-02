import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Aviso, Cargando, Dato, Encabezado, Monto, TablaCaja, Volver } from "@/components/ui";
import { Vence } from "@/components/vence";
import { requireStaff } from "@/lib/dal";
import { formatDateBo, todayLaPaz } from "@/lib/fechas";
import { REASON_LABEL } from "@/lib/labels";
import { adjustmentDetail } from "@/lib/queries";

export const metadata: Metadata = { title: "Ajuste" };

export default function AjustePage({ params }: PageProps<"/ajustes/[id]">) {
  return (
    <>
      <Volver href="/ajustes">Ajustes</Volver>
      <Suspense fallback={<Cargando alto="h-96" />}>
        <Contenido params={params} />
      </Suspense>
    </>
  );
}

async function Contenido({ params }: { params: PageProps<"/ajustes/[id]">["params"] }) {
  await requireStaff();
  const { id } = await params;
  const a = await adjustmentDetail(id);
  if (!a) notFound();
  const hoy = todayLaPaz();
  const conDiferencia = a.lines.filter((l) => l.delta !== 0);
  const valor = conDiferencia.reduce((s, l) => s + l.delta * l.lot.unitCostCents, 0);

  return (
    <>
      <Encabezado titulo={`Ajuste A-${a.number}`} descripcion={`${REASON_LABEL[a.reason]} · ${a.warehouse.name}`} />
      <div className="space-y-6">
        {a.reason === "CONTEO" &&
          (conDiferencia.length === 0 ? (
            <Aviso tono="ok">El conteo físico cuadró con el sistema en los {a.lines.length} lotes contados.</Aviso>
          ) : (
            <Aviso tono="aviso">
              {conDiferencia.length} de {a.lines.length} lotes tenían diferencia; el sistema quedó igual a lo contado.
            </Aviso>
          ))}
        <dl className="caja grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4">
          <Dato rotulo="Fecha">
            <span className="cifra">{formatDateBo(a.date)}</span>
          </Dato>
          <Dato rotulo="Registró">{a.createdBy.name}</Dato>
          <Dato rotulo="Diferencia valorizada">
            <Monto cents={valor} className={valor < 0 ? "text-alerta" : ""} />
          </Dato>
          <Dato rotulo="Notas">{a.notes ?? "—"}</Dato>
        </dl>
        <TablaCaja etiqueta="Lotes del ajuste">
          <table className="tabla">
            <thead>
              <tr>
                <th>Insumo</th>
                <th>Lote</th>
                <th>Vence</th>
                <th className="num">Sistema</th>
                <th className="num">{a.reason === "CONTEO" ? "Contado" : "Quedó"}</th>
                <th className="num">Diferencia</th>
              </tr>
            </thead>
            <tbody>
              {a.lines.map((l) => (
                <tr key={l.id}>
                  <td>
                    <Link href={`/kardex?insumo=${l.supply.id}&almacen=${a.warehouseId}`} className="enlace">
                      {l.supply.name}
                    </Link>
                  </td>
                  <td className="font-mono text-sm whitespace-nowrap">{l.lot.lotCode}</td>
                  <td>
                    <Vence expiresAt={l.lot.expiresAt} hoy={hoy} />
                  </td>
                  <td className="num">{l.systemQuantity}</td>
                  <td className="num">{l.countedQuantity}</td>
                  <td className={`num font-semibold ${l.delta < 0 ? "text-alerta" : l.delta > 0 ? "text-ok" : "text-tinta-suave"}`}>
                    {l.delta > 0 ? `+${l.delta}` : l.delta}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TablaCaja>
      </div>
    </>
  );
}
