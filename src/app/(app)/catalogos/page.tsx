import type { Metadata } from "next";
import { Suspense } from "react";
import { BotonEstado } from "@/components/boton-estado";
import { FormularioSimple, type CampoSimple } from "@/components/formulario-simple";
import { Cargando, Chip, Encabezado } from "@/components/ui";
import { prisma } from "@/lib/db";
import { canOperate, requireStaff } from "@/lib/dal";
import { cambiarEstadoCatalogo, crearCatalogo, type TipoCatalogo } from "./actions";

export const metadata: Metadata = { title: "Catálogos" };

export default function CatalogosPage() {
  return (
    <>
      <Encabezado
        titulo="Catálogos"
        descripcion="Proveedores de las compras, y prácticas, docentes y materias para registrar las salidas y ver el consumo."
      />
      <Suspense fallback={<Cargando alto="h-96" />}>
        <Contenido />
      </Suspense>
    </>
  );
}

type Item = { id: string; name: string; active: boolean; detalle?: string };

async function Contenido() {
  const user = await requireStaff();
  const orden = [{ active: "desc" as const }, { name: "asc" as const }];
  const [proveedores, practicas, docentes, materias] = await Promise.all([
    prisma.supplier.findMany({ orderBy: orden }),
    prisma.practice.findMany({ orderBy: orden }),
    prisma.teacher.findMany({ orderBy: orden }),
    prisma.subject.findMany({ orderBy: orden }),
  ]);
  const puede = canOperate(user.role);
  const nombre: CampoSimple[] = [{ name: "name", label: "Nombre", required: true, ancho: "completo" }];

  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <Seccion
        tipo="proveedor"
        titulo="Proveedores"
        puede={puede}
        items={proveedores.map((p) => ({ ...p, detalle: [p.nit && `NIT ${p.nit}`, p.phone].filter(Boolean).join(" · ") }))}
        campos={[
          { name: "name", label: "Nombre", required: true, ancho: "completo" },
          { name: "nit", label: "NIT" },
          { name: "phone", label: "Teléfono", type: "tel", inputMode: "tel" },
        ]}
      />
      <Seccion tipo="practica" titulo="Prácticas o servicios" puede={puede} items={practicas} campos={nombre} />
      <Seccion tipo="docente" titulo="Docentes" puede={puede} items={docentes} campos={nombre} />
      <Seccion tipo="materia" titulo="Materias" puede={puede} items={materias} campos={nombre} />
    </div>
  );
}

function Seccion({
  tipo,
  titulo,
  items,
  campos,
  puede,
}: {
  tipo: TipoCatalogo;
  titulo: string;
  items: Item[];
  campos: CampoSimple[];
  puede: boolean;
}) {
  return (
    <section aria-labelledby={`cat-${tipo}`} className="space-y-3">
      <h2 id={`cat-${tipo}`} className="text-lg font-semibold">
        {titulo}
      </h2>
      <ul className="caja divide-y divide-filete">
        {items.length === 0 && <li className="px-4 py-3 text-tinta-suave">Todavía no hay registros.</li>}
        {items.map((i) => (
          <li key={i.id} className="flex items-center justify-between gap-3 px-4 py-2">
            <span className={i.active ? "" : "text-tinta-suave"}>
              {i.name} {!i.active && <Chip>De baja</Chip>}
              {i.detalle && <span className="block text-xs text-tinta-suave">{i.detalle}</span>}
            </span>
            {puede && <BotonEstado activo={i.active} nombre={i.name} accion={cambiarEstadoCatalogo.bind(null, tipo, i.id)} />}
          </li>
        ))}
      </ul>
      {puede && (
        <FormularioSimple titulo={`Agregar a ${titulo.toLowerCase()}`} boton="Agregar" exito="Agregado." accion={crearCatalogo.bind(null, tipo)} campos={campos} />
      )}
    </section>
  );
}
