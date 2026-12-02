import type { Metadata } from "next";
import { Suspense } from "react";
import { Cargando, Encabezado, Vacio, Volver } from "@/components/ui";
import { requireOperador } from "@/lib/dal";
import { todayLaPaz } from "@/lib/fechas";
import { dispatchFormOptions } from "@/lib/queries";
import { FormularioSalida } from "./formulario-salida";

export const metadata: Metadata = { title: "Nueva salida" };

export default function NuevaSalidaPage() {
  return (
    <>
      <Volver href="/salidas">Salidas</Volver>
      <Encabezado
        titulo="Nueva salida por ficha"
        descripcion="Copie los datos de la ficha pagada en caja. El sistema descuenta primero el lote que vence antes y le dice qué lotes entregar."
      />
      <Suspense fallback={<Cargando alto="h-96" />}>
        <Formulario />
      </Suspense>
    </>
  );
}

async function Formulario() {
  await requireOperador();
  const o = await dispatchFormOptions();
  if (o.warehouses.length === 0) return <Vacio>No hay almacenes activos.</Vacio>;
  return (
    <FormularioSalida
      almacenes={o.warehouses}
      insumos={o.supplies}
      practicas={o.practices}
      docentes={o.teachers}
      materias={o.subjects}
      disponible={o.disponible}
      hoy={todayLaPaz()}
    />
  );
}
