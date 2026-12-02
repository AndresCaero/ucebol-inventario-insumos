"use client";

import { useState, useTransition } from "react";
import type { Result } from "@/lib/result";

/** Botón para activar o dar de baja un registro de catálogo. */
export function BotonEstado({
  activo,
  accion,
  nombre,
  textos = ["Dar de baja", "Activar"],
}: {
  activo: boolean;
  accion: (active: boolean) => Promise<Result<unknown>>;
  nombre: string;
  /** Textos del botón: [cuando está activo, cuando no]. */
  textos?: [string, string];
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  return (
    <span className="inline-flex flex-col items-start gap-1">
      <button
        type="button"
        disabled={pending}
        aria-label={`${activo ? textos[0] : textos[1]}: ${nombre}`}
        className={`boton min-h-9 px-3 text-sm ${activo ? "boton-linea" : "boton-acento"}`}
        onClick={() =>
          startTransition(async () => {
            setError(null);
            const r = await accion(!activo);
            if (!r.ok) setError(r.error);
          })
        }
      >
        {pending ? "…" : activo ? textos[0] : textos[1]}
      </button>
      {error && (
        <span role="alert" className="text-xs text-alerta">
          {error}
        </span>
      )}
    </span>
  );
}
