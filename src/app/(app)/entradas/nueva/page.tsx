import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Cargando, Encabezado, Vacio, Volver } from "@/components/ui";
import { requireOperador } from "@/lib/dal";
import { todayLaPaz } from "@/lib/fechas";
import { purchaseFormOptions } from "@/lib/queries";
import { FormularioEntrada } from "./formulario-entrada";

export const metadata: Metadata = { title: "Nueva entrada" };

export default function NuevaEntradaPage() {
  return (
    <>
      <Volver href="/entradas">Entradas</Volver>
      <Encabezado
        titulo="Nueva entrada"
        descripcion="Registre la compra tal como llegó: cada línea es un lote con su vencimiento y su costo unitario en Bs."
      />
      <Suspense fallback={<Cargando alto="h-96" />}>
        <Formulario />
      </Suspense>
    </>
  );
}

async function Formulario() {
  await requireOperador();
  const { warehouses, suppliers, supplies } = await purchaseFormOptions();
  if (suppliers.length === 0 || supplies.length === 0) {
    return (
      <Vacio>
        Primero registre al menos un proveedor en{" "}
        <Link href="/catalogos" className="enlace">
          Catálogos
        </Link>{" "}
        y un insumo en{" "}
        <Link href="/insumos" className="enlace">
          Insumos
        </Link>
        .
      </Vacio>
    );
  }
  return <FormularioEntrada almacenes={warehouses} proveedores={suppliers} insumos={supplies} hoy={todayLaPaz()} />;
}
