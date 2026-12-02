"use client";

import { useState, useTransition } from "react";
import { ROLE_LABEL } from "@/lib/labels";
import { cambiarRol } from "./actions";

export function SelectorRol({ userId, role, nombre }: { userId: string; role: string; nombre: string }) {
  const [valor, setValor] = useState(role);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <div>
      <select
        aria-label={`Rol de ${nombre}`}
        className="campo min-h-10 py-1"
        value={valor}
        disabled={pending}
        onChange={(e) => {
          const nuevo = e.target.value;
          const anterior = valor;
          setValor(nuevo);
          setError(null);
          startTransition(async () => {
            const r = await cambiarRol(userId, nuevo);
            if (!r.ok) {
              setValor(anterior);
              setError(r.error);
            }
          });
        }}
      >
        {Object.entries(ROLE_LABEL).map(([k, v]) => (
          <option key={k} value={k}>
            {v}
          </option>
        ))}
      </select>
      {error && (
        <p role="alert" className="mt-1 text-xs text-alerta">
          {error}
        </p>
      )}
    </div>
  );
}
