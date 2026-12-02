import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { SelectorAlmacen } from "@/components/selector-almacen";
import { Cargando, Chip, Encabezado, Monto, TablaCaja, Vacio } from "@/components/ui";
import { Vence } from "@/components/vence";
import { canOperate, requireStaff } from "@/lib/dal";
import { alertsData, listWarehouses } from "@/lib/queries";

export const metadata: Metadata = { title: "Alertas" };

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const TODOS = "todos";

export default function AlertasPage({ searchParams }: PageProps<"/alertas">) {
  return (
    <>
      <Encabezado
        titulo="Alertas"
        descripcion="Lotes vencidos o que vencen en los próximos 90 días, e insumos que llegaron a su stock mínimo (total de los almacenes activos)."
      />
      <Suspense fallback={<Cargando alto="h-96" />}>
        <Contenido searchParams={searchParams} />
      </Suspense>
    </>
  );
}

const GRUPOS = [
  { k: "VENCIDO", label: "Vencidos", tono: "alerta" },
  { k: "30", label: "Vencen en 30 días", tono: "alerta" },
  { k: "60", label: "En 31 a 60 días", tono: "aviso" },
  { k: "90", label: "En 61 a 90 días", tono: "aviso" },
] as const;

async function Contenido({ searchParams }: { searchParams: PageProps<"/alertas">["searchParams"] }) {
  const user = await requireStaff();
  const sp = await searchParams;
  const almacenes = (await listWarehouses()).filter((a) => a.active);
  const almacen = almacenes.find((a) => a.id === first(sp.almacen));
  const { hoy, expiry, min } = await alertsData(almacen?.id);

  return (
    <div className="space-y-8">
      <SelectorAlmacen ruta="/alertas" almacenes={almacenes} actual={almacen?.id ?? TODOS} todos={TODOS} />

      <dl className="caja grid grid-cols-2 gap-px overflow-hidden bg-filete lg:grid-cols-4">
        {GRUPOS.map((g) => (
          <div key={g.k} className="bg-carton px-5 py-4">
            <dt className="text-sm font-semibold text-tinta-suave">{g.label}</dt>
            <dd className={`cifra mt-1 text-2xl font-semibold ${expiry.counts[g.k] > 0 ? (g.tono === "alerta" ? "text-alerta" : "text-aviso") : ""}`}>
              {expiry.counts[g.k]} {expiry.counts[g.k] === 1 ? "lote" : "lotes"}
            </dd>
          </div>
        ))}
      </dl>

      <section aria-labelledby="por-vencer" className="space-y-3">
        <h2 id="por-vencer" className="text-xl font-semibold">
          Vencimientos
        </h2>
        {expiry.counts.VENCIDO > 0 && canOperate(user.role) && (
          <p className="text-sm text-tinta-suave">
            Los lotes vencidos no se entregan. Para sacarlos del inventario, regístrelos como «Baja por vencimiento» en{" "}
            <Link href="/ajustes/nuevo?motivo=VENCIDO" className="enlace">
              Ajustes
            </Link>
            .
          </p>
        )}
        {expiry.rows.length === 0 ? (
          <Vacio>Nada vence en los próximos 90 días.</Vacio>
        ) : (
          <TablaCaja etiqueta="Lotes por vencer">
            <table className="tabla">
              <thead>
                <tr>
                  <th>Insumo</th>
                  <th>Almacén</th>
                  <th>Lote</th>
                  <th>Vence</th>
                  <th className="num">Cantidad</th>
                  <th className="num">Valor</th>
                </tr>
              </thead>
              <tbody>
                {expiry.rows.map((r) => (
                  <tr key={`${r.lotId}-${r.warehouseId}`}>
                    <td>
                      <Link href={`/kardex?insumo=${r.supplyId}&almacen=${r.warehouseId}`} className="enlace">
                        {r.supplyName}
                      </Link>
                    </td>
                    <td>{r.warehouseName}</td>
                    <td className="font-mono text-sm whitespace-nowrap">{r.lotCode}</td>
                    <td>
                      <Vence expiresAt={r.expiresAt} hoy={hoy} />
                    </td>
                    <td className="num">
                      {r.quantity} {r.unit}
                    </td>
                    <td className="num">
                      <Monto cents={r.valueCents} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TablaCaja>
        )}
      </section>

      <section aria-labelledby="bajo-minimo" className="space-y-3">
        <h2 id="bajo-minimo" className="text-xl font-semibold">
          Stock mínimo
        </h2>
        <p className="text-sm text-tinta-suave">Se compara el total de todos los almacenes activos con el mínimo del insumo.</p>
        {min.length === 0 ? (
          <Vacio>Ningún insumo está en su mínimo.</Vacio>
        ) : (
          <TablaCaja etiqueta="Insumos en su stock mínimo">
            <table className="tabla">
              <thead>
                <tr>
                  <th>Insumo</th>
                  <th className="num">Hay</th>
                  <th className="num">Mínimo</th>
                  <th className="num">Faltan para el mínimo</th>
                </tr>
              </thead>
              <tbody>
                {min.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <Link href={`/insumos/${s.id}`} className="enlace">
                        {s.name}
                      </Link>
                      <span className="ml-2 font-mono text-xs text-tinta-suave">{s.code}</span>
                    </td>
                    <td className="num">
                      <span className="inline-flex items-center gap-1.5">
                        {s.total === 0 && <Chip tono="alerta">agotado</Chip>}
                        {s.total} {s.unit}
                      </span>
                    </td>
                    <td className="num">{s.minStock}</td>
                    <td className="num font-semibold">{Math.max(s.missing, 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TablaCaja>
        )}
      </section>
    </div>
  );
}
