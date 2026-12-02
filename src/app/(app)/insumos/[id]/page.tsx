import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BotonEstado } from "@/components/boton-estado";
import { FormularioSimple } from "@/components/formulario-simple";
import { Cargando, Encabezado, Monto, TablaCaja, Vacio, Volver } from "@/components/ui";
import { Vence } from "@/components/vence";
import { prisma } from "@/lib/db";
import { canOperate, requireStaff } from "@/lib/dal";
import { todayLaPaz } from "@/lib/fechas";
import { CATEGORY_LABEL } from "@/lib/labels";
import { cambiarEstadoInsumo, editarInsumo } from "../actions";

export const metadata: Metadata = { title: "Insumo" };

export default function InsumoPage({ params }: PageProps<"/insumos/[id]">) {
  return (
    <>
      <Volver href="/insumos">Insumos</Volver>
      <Suspense fallback={<Cargando alto="h-96" />}>
        <Contenido params={params} />
      </Suspense>
    </>
  );
}

async function Contenido({ params }: { params: PageProps<"/insumos/[id]">["params"] }) {
  const user = await requireStaff();
  const { id } = await params;
  const s = await prisma.supply.findUnique({
    where: { id },
    include: {
      stocks: {
        where: { quantity: { gt: 0 } },
        include: { warehouse: { select: { id: true, name: true, sortOrder: true } }, lot: true },
      },
    },
  });
  if (!s) notFound();
  const hoy = todayLaPaz();
  const puede = canOperate(user.role);
  const stocks = [...s.stocks].sort(
    (a, b) =>
      a.warehouse.sortOrder - b.warehouse.sortOrder ||
      (a.lot.expiresAt?.getTime() ?? Number.MAX_SAFE_INTEGER) - (b.lot.expiresAt?.getTime() ?? Number.MAX_SAFE_INTEGER),
  );

  return (
    <>
      <Encabezado titulo={s.name} descripcion={`${s.code} · ${CATEGORY_LABEL[s.category]}${s.active ? "" : " · dado de baja"}`}>
        <Link href={`/kardex?insumo=${s.id}`} className="boton boton-linea">
          Ver kardex
        </Link>
        {puede && <BotonEstado activo={s.active} nombre={s.name} accion={cambiarEstadoInsumo.bind(null, s.id)} />}
      </Encabezado>
      <div className="grid gap-8 lg:grid-cols-[3fr_2fr]">
        <section aria-labelledby="lotes" className="space-y-3">
          <h2 id="lotes" className="text-lg font-semibold">
            Lotes con existencia
          </h2>
          {stocks.length === 0 ? (
            <Vacio>No hay existencias de este insumo.</Vacio>
          ) : (
            <TablaCaja etiqueta="Lotes con existencia">
              <table className="tabla">
                <thead>
                  <tr>
                    <th>Almacén</th>
                    <th>Lote</th>
                    <th>Vence</th>
                    <th className="num">Cantidad</th>
                    <th className="num">Costo unitario</th>
                  </tr>
                </thead>
                <tbody>
                  {stocks.map((st) => (
                    <tr key={st.id}>
                      <td>{st.warehouse.name}</td>
                      <td className="font-mono text-sm whitespace-nowrap">{st.lot.lotCode}</td>
                      <td>
                        <Vence expiresAt={st.lot.expiresAt} hoy={hoy} />
                      </td>
                      <td className="num">{st.quantity}</td>
                      <td className="num">
                        <Monto cents={st.lot.unitCostCents} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TablaCaja>
          )}
        </section>
        {puede && (
          <FormularioSimple
            titulo="Editar insumo"
            boton="Guardar cambios"
            exito="Cambios guardados."
            limpiar={false}
            accion={editarInsumo.bind(null, s.id)}
            campos={[
              { name: "code", label: "Código interno", required: true, defaultValue: s.code },
              { name: "category", label: "Categoría", required: true, options: CATEGORY_LABEL, defaultValue: s.category },
              { name: "name", label: "Nombre", required: true, ancho: "completo", defaultValue: s.name },
              { name: "presentation", label: "Presentación", defaultValue: s.presentation ?? "" },
              { name: "unit", label: "Se cuenta por", required: true, defaultValue: s.unit },
              { name: "minStock", label: "Stock mínimo", required: true, inputMode: "numeric", defaultValue: String(s.minStock) },
              {
                name: "vence",
                label: "¿Vence?",
                required: true,
                options: { SI: "Sí, tiene vencimiento", NO: "No vence (instrumental)" },
                defaultValue: s.tracksExpiry ? "SI" : "NO",
              },
            ]}
          />
        )}
      </div>
    </>
  );
}
