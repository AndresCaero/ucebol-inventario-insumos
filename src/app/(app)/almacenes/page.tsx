import type { Metadata } from "next";
import { Suspense } from "react";
import { BotonEstado } from "@/components/boton-estado";
import { FormularioSimple } from "@/components/formulario-simple";
import { Cargando, Chip, Encabezado, Monto } from "@/components/ui";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/dal";
import { cambiarEstadoAlmacen, renombrarAlmacen } from "./actions";

export const metadata: Metadata = { title: "Almacenes" };

export default function AlmacenesPage() {
  return (
    <>
      <Encabezado
        titulo="Almacenes"
        descripcion="La clínica tiene hasta tres almacenes. Un almacén inactivo no aparece en entradas, salidas ni alertas; para desactivarlo debe quedar vacío."
      />
      <Suspense fallback={<Cargando />}>
        <Contenido />
      </Suspense>
    </>
  );
}

async function Contenido() {
  await requireAdmin();
  const [almacenes, stocks] = await Promise.all([
    prisma.warehouse.findMany({ orderBy: { sortOrder: "asc" } }),
    prisma.stock.findMany({ where: { quantity: { gt: 0 } }, select: { warehouseId: true, quantity: true, lot: { select: { unitCostCents: true } } } }),
  ]);
  const valor = new Map<string, number>();
  for (const s of stocks) valor.set(s.warehouseId, (valor.get(s.warehouseId) ?? 0) + s.quantity * s.lot.unitCostCents);

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      {almacenes.map((a) => (
        <section key={a.id} aria-labelledby={`alm-${a.id}`} className="space-y-3">
          <div className="caja space-y-2 p-5">
            <div className="flex items-start justify-between gap-2">
              <h2 id={`alm-${a.id}`} className="text-lg font-semibold">
                {a.name}
              </h2>
              {a.active ? <Chip tono="ok">Activo</Chip> : <Chip>Inactivo</Chip>}
            </div>
            <p className="text-sm text-tinta-suave">
              Código {a.code} · existencias por <Monto cents={valor.get(a.id) ?? 0} />
            </p>
            <BotonEstado activo={a.active} nombre={a.name} accion={cambiarEstadoAlmacen.bind(null, a.id)} />
          </div>
          <FormularioSimple
            titulo="Cambiar nombre"
            boton="Guardar"
            exito="Nombre actualizado."
            limpiar={false}
            accion={renombrarAlmacen.bind(null, a.id)}
            campos={[{ name: "name", label: "Nombre", required: true, ancho: "completo", defaultValue: a.name }]}
          />
        </section>
      ))}
    </div>
  );
}
