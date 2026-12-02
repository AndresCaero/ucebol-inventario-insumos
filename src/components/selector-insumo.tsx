import { CATEGORY_LABEL } from "@/lib/labels";

export type InsumoOpcion = {
  id: string;
  code: string;
  name: string;
  presentation: string | null;
  unit: string;
  category: string;
  tracksExpiry: boolean;
};

/** Lista de insumos agrupada por categoría (médico / odontológico). */
export function SelectorInsumo({
  insumos,
  value,
  onChange,
  etiqueta = "Insumo",
  extra,
}: {
  insumos: InsumoOpcion[];
  value: string;
  onChange: (id: string) => void;
  etiqueta?: string;
  /** Texto adicional por insumo (p. ej. "hay 40"). */
  extra?: (id: string) => string | undefined;
}) {
  const grupos = Object.entries(CATEGORY_LABEL).map(([cat, label]) => ({
    label,
    items: insumos.filter((i) => i.category === cat),
  }));
  return (
    <label className="block">
      <span className="etiqueta">{etiqueta}</span>
      <select className="campo" value={value} onChange={(e) => onChange(e.target.value)} required>
        <option value="">Elija el insumo…</option>
        {grupos
          .filter((g) => g.items.length > 0)
          .map((g) => (
            <optgroup key={g.label} label={g.label}>
              {g.items.map((i) => {
                const mas = extra?.(i.id);
                return (
                  <option key={i.id} value={i.id}>
                    {i.code} · {i.name}
                    {i.presentation ? ` (${i.presentation})` : ""}
                    {mas ? ` · ${mas}` : ""}
                  </option>
                );
              })}
            </optgroup>
          ))}
      </select>
    </label>
  );
}
