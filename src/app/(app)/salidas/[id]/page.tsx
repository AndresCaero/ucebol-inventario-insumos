import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Aviso, Cargando, Dato, Encabezado, Monto, TablaCaja, Volver } from "@/components/ui";
import { Vence } from "@/components/vence";
import { requireStaff } from "@/lib/dal";
import { formatDateBo, todayLaPaz } from "@/lib/fechas";
import { RECIPIENT_LABEL } from "@/lib/labels";
import { dispatchDetail } from "@/lib/queries";

export const metadata: Metadata = { title: "Salida" };

export default function SalidaPage({ params, searchParams }: PageProps<"/salidas/[id]">) {
  return (
    <>
      <Volver href="/salidas">Salidas</Volver>
      <Suspense fallback={<Cargando alto="h-96" />}>
        <Contenido params={params} searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Contenido({
  params,
  searchParams,
}: {
  params: PageProps<"/salidas/[id]">["params"];
  searchParams: PageProps<"/salidas/[id]">["searchParams"];
}) {
  await requireStaff();
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const s = await dispatchDetail(id);
  if (!s) notFound();
  const hoy = todayLaPaz();
  const nueva = sp.nueva === "1";
  let fila = 0;

  return (
    <>
      <Encabezado titulo={`Salida S-${s.number}`} descripcion={`Ficha ${s.ticketNumber} · ${s.warehouse.name}`} />
      <div className="space-y-6">
        {nueva && <Aviso tono="ok">Salida registrada. Entregue los lotes de la tabla «Qué lotes entregar».</Aviso>}
        <dl className="caja grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4">
          <Dato rotulo="N.º de ficha">
            <span className="cifra text-lg font-semibold">{s.ticketNumber}</span>
          </Dato>
          <Dato rotulo="Fecha de la ficha">
            <span className="cifra">{formatDateBo(s.ticketDate)}</span>
          </Dato>
          <Dato rotulo="Entregado">
            <span className="cifra">{formatDateBo(s.date)}</span> · {s.createdBy.name}
          </Dato>
          <Dato rotulo={RECIPIENT_LABEL[s.recipientType]}>{s.recipientName}</Dato>
          <Dato rotulo="Práctica o servicio">{s.practice?.name ?? "—"}</Dato>
          <Dato rotulo="Docente">{s.teacher?.name ?? "—"}</Dato>
          <Dato rotulo="Materia">{s.subject?.name ?? "—"}</Dato>
          <Dato rotulo="Valor de lo entregado">
            <Monto cents={s.totalCostCents} />
          </Dato>
          {s.notes && (
            <div className="sm:col-span-2 lg:col-span-4">
              <Dato rotulo="Notas">{s.notes}</Dato>
            </div>
          )}
        </dl>

        <section aria-labelledby="lotes-entregar" className="space-y-3">
          <h2 id="lotes-entregar" className="text-lg font-semibold">
            Qué lotes entregar
          </h2>
          <p className="text-sm text-tinta-suave">Primero el lote que vence antes (FEFO). El costo es el de cada lote.</p>
          <TablaCaja etiqueta="Lotes descontados">
            <table className="tabla">
              <thead>
                <tr>
                  <th>Insumo</th>
                  <th>Lote</th>
                  <th>Vence</th>
                  <th className="num">Cantidad</th>
                  <th className="num">Costo</th>
                </tr>
              </thead>
              <tbody>
                {s.lines.map((l) => {
                  const movs = s.movements.filter((m) => m.supplyId === l.supplyId);
                  return movs.map((m, i) => {
                    // Recién registrada: los lotes aparecen en orden FEFO (demora con tope)
                    // y el primero de cada insumo se enciende, porque es el que se saca primero.
                    const orden = fila++;
                    const primero = nueva && i === 0 ? "celda-primero" : "";
                    return (
                    <tr
                      key={m.id}
                      className={nueva ? "lote-fefo" : undefined}
                      style={nueva ? { animationDelay: `${Math.min(orden * 70, 420)}ms` } : undefined}
                    >
                      {i === 0 && (
                        <td rowSpan={movs.length}>
                          <Link href={`/kardex?insumo=${l.supply.id}&almacen=${s.warehouseId}`} className="enlace">
                            {l.supply.name}
                          </Link>
                          <span className="block text-xs text-tinta-suave">
                            {l.quantity} {l.supply.unit} en total
                          </span>
                        </td>
                      )}
                      <td className={`font-mono text-sm whitespace-nowrap ${primero}`}>{m.lot.lotCode}</td>
                      <td className={primero}>
                        <Vence expiresAt={m.lot.expiresAt} hoy={hoy} />
                      </td>
                      <td className={`num ${primero}`}>{-m.quantity}</td>
                      <td className={`num ${primero}`}>
                        <Monto cents={-m.quantity * m.unitCostCents} />
                      </td>
                    </tr>
                    );
                  });
                })}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={4}>Total</td>
                  <td className="num">
                    <Monto cents={s.totalCostCents} />
                  </td>
                </tr>
              </tfoot>
            </table>
          </TablaCaja>
        </section>
      </div>
    </>
  );
}
