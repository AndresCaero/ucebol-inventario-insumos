import type { Metadata } from "next";
import { Suspense } from "react";
import { Cargando, Encabezado, Vacio, Volver } from "@/components/ui";
import { requireOperador } from "@/lib/dal";
import { todayLaPaz } from "@/lib/fechas";
import { transferFormOptions } from "@/lib/queries";
import { FormularioTraslado } from "./formulario-traslado";

export const metadata: Metadata = { title: "Nuevo traslado" };

export default function NuevoTrasladoPage() {
  return (
    <>
      <Volver href="/traslados">Traslados</Volver>
      <Encabezado titulo="Nuevo traslado" descripcion="Elija de dónde salen y adónde llegan los insumos. Los lotes vencidos no se trasladan." />
      <Suspense fallback={<Cargando alto="h-96" />}>
        <Formulario />
      </Suspense>
    </>
  );
}

async function Formulario() {
  await requireOperador();
  const o = await transferFormOptions();
  if (o.warehouses.length < 2) return <Vacio>Se necesitan al menos dos almacenes activos para hacer un traslado.</Vacio>;
  return <FormularioTraslado almacenes={o.warehouses} insumos={o.supplies} disponible={o.disponible} hoy={todayLaPaz()} />;
}
