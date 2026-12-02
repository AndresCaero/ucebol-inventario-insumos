import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { FormularioSimple } from "@/components/formulario-simple";
import { Cargando, Chip, Encabezado, TablaCaja, Vacio } from "@/components/ui";
import { canOperate, requireStaff } from "@/lib/dal";
import { isBelowMin } from "@/lib/inventario/vencimiento";
import { CATEGORY_LABEL } from "@/lib/labels";
import { supplyList } from "@/lib/queries";
import { crearInsumo } from "./actions";

export const metadata: Metadata = { title: "Insumos" };

export default function InsumosPage() {
  return (
    <>
      <Encabezado
        titulo="Insumos"
        descripcion="Catálogo de insumos médicos y odontológicos. El stock mínimo se compara con el total de los almacenes activos."
      />
      <Suspense fallback={<Cargando />}>
        <Contenido />
      </Suspense>
    </>
  );
}

async function Contenido() {
  const user = await requireStaff();
  const insumos = await supplyList();
  return (
    <div className="grid gap-8 lg:grid-cols-[3fr_2fr]">
      {insumos.length === 0 ? (
        <Vacio>Todavía no hay insumos.</Vacio>
      ) : (
        <TablaCaja etiqueta="Insumos">
          <table className="tabla">
            <thead>
              <tr>
                <th>Código</th>
                <th>Insumo</th>
                <th>Categoría</th>
                <th className="num">Existencia</th>
                <th className="num">Mínimo</th>
              </tr>
            </thead>
            <tbody>
              {insumos.map((s) => (
                <tr key={s.id} className={s.active ? "" : "text-tinta-suave"}>
                  <td className="font-mono text-sm whitespace-nowrap">{s.code}</td>
                  <td>
                    <Link href={`/insumos/${s.id}`} className="enlace">
                      {s.name}
                    </Link>
                    <span className="block text-xs text-tinta-suave">
                      {s.presentation ? `${s.presentation} · ` : ""}se cuenta por {s.unit}
                      {s.tracksExpiry ? "" : " · no vence"}
                    </span>
                    {!s.active && <Chip>De baja</Chip>}
                  </td>
                  <td>{CATEGORY_LABEL[s.category]}</td>
                  <td className="num">
                    <span className="inline-flex items-center gap-1.5">
                      {s.active && isBelowMin(s.total, s.minStock) && <Chip tono="alerta">bajo mínimo</Chip>}
                      {s.total}
                    </span>
                  </td>
                  <td className="num">{s.minStock}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TablaCaja>
      )}
      {canOperate(user.role) && (
        <FormularioSimple
          titulo="Nuevo insumo"
          boton="Crear insumo"
          exito="Insumo creado. Ya puede registrar su entrada."
          accion={crearInsumo}
          campos={[
            { name: "code", label: "Código interno", required: true, ayuda: "Por ejemplo MED-010 u ODO-020." },
            { name: "category", label: "Categoría", required: true, options: CATEGORY_LABEL },
            { name: "name", label: "Nombre", required: true, ancho: "completo" },
            { name: "presentation", label: "Presentación", ayuda: "Por ejemplo «Caja x 100»." },
            { name: "unit", label: "Se cuenta por", required: true, defaultValue: "unidad", ayuda: "unidad, caja, frasco, par…" },
            { name: "minStock", label: "Stock mínimo", required: true, inputMode: "numeric", defaultValue: "0" },
            { name: "vence", label: "¿Vence?", required: true, options: { SI: "Sí, tiene vencimiento", NO: "No vence (instrumental)" } },
          ]}
        />
      )}
    </div>
  );
}
