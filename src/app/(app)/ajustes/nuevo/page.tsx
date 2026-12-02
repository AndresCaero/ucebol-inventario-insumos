import type { Metadata } from "next";
import { Suspense } from "react";
import { SelectorAlmacen } from "@/components/selector-almacen";
import { Cargando, Encabezado, Vacio, Volver } from "@/components/ui";
import { requireOperador } from "@/lib/dal";
import { todayLaPaz } from "@/lib/fechas";
import { REASON_LABEL } from "@/lib/labels";
import { listWarehouses, lotsForAdjustment } from "@/lib/queries";
import { FormularioAjuste } from "./formulario-ajuste";

export const metadata: Metadata = { title: "Nuevo ajuste" };

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const MOTIVOS = ["CONTEO", "VENCIDO", "MERMA", "OTRO"] as const;
type Motivo = (typeof MOTIVOS)[number];

const AYUDA: Record<Motivo, string> = {
  CONTEO: "Cuente lo que hay en el estante y escriba la cantidad real de cada lote. Se guarda el conteo completo y las diferencias quedan en el kardex.",
  VENCIDO: "Lotes vencidos de este almacén. Quedan en 0: se dan de baja y salen del inventario.",
  MERMA: "Baje la cantidad de los lotes que se rompieron, perdieron o deterioraron. Explique qué pasó en las notas.",
  OTRO: "Corrija la cantidad de los lotes que haga falta. Explique el motivo en las notas.",
};

export default function NuevoAjustePage({ searchParams }: PageProps<"/ajustes/nuevo">) {
  return (
    <>
      <Volver href="/ajustes">Ajustes</Volver>
      <Suspense fallback={<Cargando alto="h-96" />}>
        <Contenido searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Contenido({ searchParams }: { searchParams: PageProps<"/ajustes/nuevo">["searchParams"] }) {
  await requireOperador();
  const sp = await searchParams;
  const pedido = first(sp.motivo) ?? "";
  const motivo: Motivo = (MOTIVOS as readonly string[]).includes(pedido) ? (pedido as Motivo) : "CONTEO";
  const almacenes = await listWarehouses();
  const almacen = almacenes.find((a) => a.id === first(sp.almacen)) ?? almacenes.find((a) => a.active) ?? almacenes[0];
  if (!almacen) return <Vacio>No hay almacenes.</Vacio>;
  const lotes = await lotsForAdjustment(almacen.id, motivo === "VENCIDO");

  return (
    <>
      <Encabezado titulo={REASON_LABEL[motivo]} descripcion={AYUDA[motivo]} />
      <div className="space-y-4">
        <nav aria-label="Motivo" className="flex flex-wrap gap-2">
          {MOTIVOS.map((m) => (
            <a
              key={m}
              href={`/ajustes/nuevo?motivo=${m}&almacen=${almacen.id}`}
              aria-current={m === motivo ? "page" : undefined}
              className={`boton min-h-10 px-4 text-sm ${m === motivo ? "boton-primario" : "boton-linea"}`}
            >
              {REASON_LABEL[m]}
            </a>
          ))}
        </nav>
        <SelectorAlmacen ruta="/ajustes/nuevo" almacenes={almacenes} actual={almacen.id} extra={{ motivo }} />
        {lotes.length === 0 ? (
          <Vacio>{motivo === "VENCIDO" ? `No hay lotes vencidos en ${almacen.name}.` : `${almacen.name} no tiene existencias.`}</Vacio>
        ) : (
          <FormularioAjuste key={`${almacen.id}-${motivo}`} almacenId={almacen.id} motivo={motivo} lotes={lotes} hoy={todayLaPaz()} />
        )}
      </div>
    </>
  );
}
