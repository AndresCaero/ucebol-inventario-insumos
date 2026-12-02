import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Cargando, Encabezado, Monto } from "@/components/ui";
import { canOperate, requireStaff } from "@/lib/dal";
import { formatDateBo } from "@/lib/fechas";
import { RECIPIENT_LABEL } from "@/lib/labels";
import { alertsData, listDispatches, listWarehouses } from "@/lib/queries";

export const metadata: Metadata = { title: "Panel" };

export default function PanelPage() {
  return (
    <>
      <Encabezado titulo="Panel" descripcion="Lo urgente del inventario de insumos, de un vistazo." />
      <Suspense fallback={<Cargando alto="h-96" />}>
        <Contenido />
      </Suspense>
    </>
  );
}

function Tarjeta({ href, rotulo, valor, tono }: { href: string; rotulo: string; valor: React.ReactNode; tono?: "alerta" | "aviso" }) {
  const color = tono === "alerta" ? "text-alerta" : tono === "aviso" ? "text-aviso" : "";
  return (
    <Link href={href} className="block bg-carton px-5 py-4 no-underline hover:bg-banco">
      <span className="block text-sm font-semibold text-tinta-suave">{rotulo}</span>
      <span className={`cifra mt-1 block text-2xl font-semibold ${color}`}>{valor}</span>
    </Link>
  );
}

async function Contenido() {
  const user = await requireStaff();
  const { hoy, expiry, min, stock } = await alertsData();
  const [almacenes, salidas] = await Promise.all([listWarehouses(true), listDispatches({ desde: hoy, hasta: hoy })]);
  const urgentes = expiry.counts.VENCIDO + expiry.counts["30"];

  return (
    <div className="space-y-8">
      {canOperate(user.role) && (
        <div className="flex flex-wrap gap-2">
          <Link href="/salidas/nueva" className="boton boton-acento">
            + Salida por ficha
          </Link>
          <Link href="/entradas/nueva" className="boton boton-linea">
            + Entrada por compra
          </Link>
        </div>
      )}

      <div className="caja grid grid-cols-2 gap-px overflow-hidden bg-filete lg:grid-cols-3">
        <Tarjeta href="/alertas" rotulo="Lotes vencidos" valor={expiry.counts.VENCIDO} tono={expiry.counts.VENCIDO > 0 ? "alerta" : undefined} />
        <Tarjeta href="/alertas" rotulo="Vencen en 30 días" valor={expiry.counts["30"]} tono={expiry.counts["30"] > 0 ? "alerta" : undefined} />
        <Tarjeta
          href="/alertas"
          rotulo="Vencen en 31 a 90 días"
          valor={expiry.counts["60"] + expiry.counts["90"]}
          tono={expiry.counts["60"] + expiry.counts["90"] > 0 ? "aviso" : undefined}
        />
        <Tarjeta href="/alertas" rotulo="Insumos en su mínimo" valor={min.length} tono={min.length > 0 ? "aviso" : undefined} />
        <Tarjeta href="/salidas" rotulo="Salidas de hoy" valor={salidas.length} />
        <Tarjeta href="/reportes" rotulo="Valor de las existencias" valor={<Monto cents={stock.totalCents} />} />
      </div>

      {urgentes > 0 && (
        <p className="aviso-entra atencion rounded-md bg-alerta-claro px-4 py-3 text-alerta">
          Hay {urgentes} {urgentes === 1 ? "lote vencido o por vencer" : "lotes vencidos o por vencer"} en 30 días.{" "}
          <Link href="/alertas" className="font-semibold underline">
            Ver alertas
          </Link>
        </p>
      )}

      <section aria-labelledby="hoy" className="space-y-3">
        <h2 id="hoy" className="text-xl font-semibold">
          Entregas de hoy · {formatDateBo(new Date(`${hoy}T12:00:00-04:00`))}
        </h2>
        {salidas.length === 0 ? (
          <p className="text-tinta-suave">Todavía no hay entregas hoy.</p>
        ) : (
          <ul className="caja divide-y divide-filete">
            {salidas.slice(0, 10).map((s) => (
              <li key={s.id} className="flex flex-wrap items-baseline justify-between gap-2 px-4 py-2">
                <Link href={`/salidas/${s.id}`} className="enlace">
                  S-{s.number} · ficha {s.ticketNumber}
                </Link>
                <span className="text-sm text-tinta-suave">
                  {s.recipientName} ({RECIPIENT_LABEL[s.recipientType].toLowerCase()}) · {s.warehouse.name}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <p className="text-sm text-tinta-suave">Almacenes activos: {almacenes.map((a) => a.name).join(" · ")}.</p>
    </div>
  );
}
