import type { Metadata } from "next";
import { Suspense } from "react";
import { FiltroFechas } from "@/components/filtro-fechas";
import { Aviso, Cargando, Encabezado, Monto, TablaCaja, Vacio } from "@/components/ui";
import { requireStaff } from "@/lib/dal";
import { MOVEMENT_LABEL } from "@/lib/labels";
import { reportData } from "@/lib/queries";
import { rangeFromSearchParams } from "@/lib/rango";
import type { ConsumptionRow } from "@/lib/reports/build";

export const metadata: Metadata = { title: "Reportes" };

export default function ReportesPage({ searchParams }: PageProps<"/reportes">) {
  return (
    <>
      <Encabezado
        titulo="Reportes"
        descripcion="Existencias valorizadas por lote, movimientos del período y consumo por práctica, docente, materia e insumo. Descárguelos en Excel o PDF."
      />
      <Suspense fallback={<Cargando alto="h-96" />}>
        <Contenido searchParams={searchParams} />
      </Suspense>
    </>
  );
}

function TablaConsumo({ titulo, filas, columna }: { titulo: string; filas: ConsumptionRow[]; columna: string }) {
  const id = `c-${columna}`;
  return (
    <section aria-labelledby={id} className="space-y-2">
      <h3 id={id} className="font-semibold">
        {titulo}
      </h3>
      {filas.length === 0 ? (
        <Vacio>Sin salidas en el período.</Vacio>
      ) : (
        <TablaCaja etiqueta={titulo}>
          <table className="tabla">
            <thead>
              <tr>
                <th>{columna}</th>
                <th className="num">Fichas</th>
                <th className="num">Unidades</th>
                <th className="num">Valor</th>
              </tr>
            </thead>
            <tbody>
              {filas.map((f) => (
                <tr key={f.key}>
                  <td>{f.key}</td>
                  <td className="num">{f.dispatches}</td>
                  <td className="num">{f.quantity}</td>
                  <td className="num">
                    <Monto cents={f.valueCents} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TablaCaja>
      )}
    </section>
  );
}

async function Contenido({ searchParams }: { searchParams: PageProps<"/reportes">["searchParams"] }) {
  await requireStaff();
  const { desde, hasta, mesActual } = rangeFromSearchParams(await searchParams);
  const r = await reportData(desde, hasta);
  const descarga = (formato: "xlsx" | "pdf") => `/reportes/descargar?formato=${formato}&desde=${desde}&hasta=${hasta}`;

  return (
    <div className="space-y-8">
      <FiltroFechas ruta="/reportes" desde={desde} hasta={hasta} mesActual={mesActual} />
      <div className="flex flex-wrap gap-2">
        {/* Enlaces de descarga normales: el navegador baja el archivo. */}
        <a href={descarga("xlsx")} className="boton boton-acento" download>
          Descargar Excel
        </a>
        <a href={descarga("pdf")} className="boton boton-primario" download>
          Descargar PDF
        </a>
      </div>

      {r.diferencias.length === 0 ? (
        <Aviso tono="ok">Las existencias cuadran con el kardex: cada lote tiene en stock exactamente la suma de sus movimientos.</Aviso>
      ) : (
        <Aviso tono="error">
          Hay {r.diferencias.length} {r.diferencias.length === 1 ? "lote que no cuadra" : "lotes que no cuadran"} con el kardex. Avise a
          Sistemas antes de registrar más movimientos.
        </Aviso>
      )}

      <section aria-labelledby="r-existencias" className="space-y-3">
        <h2 id="r-existencias" className="text-xl font-semibold">
          Existencias al día de hoy · <Monto cents={r.stock.totalCents} />
        </h2>
        {r.stock.rows.length === 0 ? (
          <Vacio>No hay existencias.</Vacio>
        ) : (
          <TablaCaja etiqueta="Existencias valorizadas">
            <table className="tabla">
              <thead>
                <tr>
                  <th>Almacén</th>
                  <th>Insumo</th>
                  <th className="num">Lotes</th>
                  <th className="num">Cantidad</th>
                  <th className="num">Valor</th>
                </tr>
              </thead>
              <tbody>
                {r.stock.rows.map((s) => (
                  <tr key={`${s.warehouseName}-${s.supplyId}`}>
                    <td>{s.warehouseName}</td>
                    <td>{s.supplyName}</td>
                    <td className="num">{s.lots}</td>
                    <td className="num">
                      {s.quantity} {s.unit}
                    </td>
                    <td className="num">
                      <Monto cents={s.valueCents} />
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={4}>Total valorizado por lote</td>
                  <td className="num">
                    <Monto cents={r.stock.totalCents} />
                  </td>
                </tr>
              </tfoot>
            </table>
          </TablaCaja>
        )}
      </section>

      <section aria-labelledby="r-movimientos" className="space-y-3">
        <h2 id="r-movimientos" className="text-xl font-semibold">
          Movimientos del período
        </h2>
        <TablaCaja etiqueta="Movimientos por tipo">
          <table className="tabla">
            <thead>
              <tr>
                <th>Movimiento</th>
                <th className="num">Renglones de kardex</th>
                <th className="num">Unidades</th>
                <th className="num">Valor</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(MOVEMENT_LABEL).map(([k, label]) => {
                const t = r.totales[k] ?? { count: 0, quantity: 0, valueCents: 0 };
                return (
                  <tr key={k}>
                    <td>{label}</td>
                    <td className="num">{t.count}</td>
                    <td className="num">{t.quantity}</td>
                    <td className="num">
                      <Monto cents={t.valueCents} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </TablaCaja>
        <p className="text-sm text-tinta-suave">Las salidas y los ajustes negativos aparecen con signo menos. Los traslados se compensan entre sí.</p>
      </section>

      <section aria-labelledby="r-consumo" className="space-y-6">
        <h2 id="r-consumo" className="text-xl font-semibold">
          Consumo por salidas con ficha
        </h2>
        <div className="grid gap-6 lg:grid-cols-2">
          <TablaConsumo titulo="Por práctica o servicio" columna="Práctica" filas={r.consumo.practice} />
          <TablaConsumo titulo="Por docente" columna="Docente" filas={r.consumo.teacher} />
          <TablaConsumo titulo="Por materia" columna="Materia" filas={r.consumo.subject} />
          <TablaConsumo titulo="Por categoría" columna="Categoría" filas={r.consumo.category} />
        </div>
        <TablaConsumo titulo="Por insumo (de mayor a menor valor)" columna="Insumo" filas={r.consumo.supply} />
      </section>
    </div>
  );
}
