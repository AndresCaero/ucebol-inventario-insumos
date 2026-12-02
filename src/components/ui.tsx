import Link from "next/link";
import { formatBs } from "@/lib/money";

export function Monto({ cents, className = "" }: { cents: number; className?: string }) {
  return <span className={`cifra whitespace-nowrap ${className}`}>{formatBs(cents)}</span>;
}

const CHIP = "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap";

export type Tono = "ok" | "aviso" | "alerta" | "neutro" | "acento";

const TONO: Record<Tono, string> = {
  ok: "bg-ok-claro text-ok",
  aviso: "bg-aviso-claro text-aviso",
  alerta: "bg-alerta-claro text-alerta",
  neutro: "bg-banco text-tinta-suave",
  acento: "bg-acento-claro text-acento-oscuro",
};

export function Chip({ tono = "neutro", children }: { tono?: Tono; children: React.ReactNode }) {
  return <span className={`${CHIP} ${TONO[tono]}`}>{children}</span>;
}

export function Encabezado({
  titulo,
  descripcion,
  children,
}: {
  titulo: string;
  descripcion?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-semibold text-balance sm:text-3xl">{titulo}</h1>
        {descripcion && <p className="mt-1 max-w-3xl text-pretty text-tinta-suave">{descripcion}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  );
}

export function Vacio({ children }: { children: React.ReactNode }) {
  return <p className="caja px-5 py-8 text-center text-tinta-suave">{children}</p>;
}

export function Cargando({ alto = "h-64" }: { alto?: string }) {
  return <div className={`${alto} animate-pulse rounded-lg bg-banco`} aria-busy="true" aria-label="Cargando" />;
}

export function Volver({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="mb-4 inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-tinta-suave hover:text-tinta">
      <span aria-hidden>←</span> {children}
    </Link>
  );
}

/** Contenedor de tabla con desplazamiento horizontal en pantallas chicas. */
export function TablaCaja({ children, etiqueta }: { children: React.ReactNode; etiqueta: string }) {
  return (
    <div className="caja overflow-x-auto" role="region" aria-label={etiqueta} tabIndex={0}>
      {children}
    </div>
  );
}

export function Aviso({ tono = "info", children }: { tono?: "info" | "error" | "ok" | "aviso"; children: React.ReactNode }) {
  const t =
    tono === "error"
      ? "bg-alerta-claro text-alerta"
      : tono === "ok"
        ? "bg-ok-claro text-ok"
        : tono === "aviso"
          ? "bg-aviso-claro text-aviso"
          : "bg-acento-claro text-acento-oscuro";
  return (
    <p role={tono === "error" ? "alert" : "status"} className={`aviso-entra rounded-md px-3 py-2 text-sm ${t}`}>
      {children}
    </p>
  );
}

/** Dato con rótulo para fichas de detalle. */
export function Dato({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-sm font-semibold text-tinta-suave">{rotulo}</dt>
      <dd className="mt-0.5">{children}</dd>
    </div>
  );
}
