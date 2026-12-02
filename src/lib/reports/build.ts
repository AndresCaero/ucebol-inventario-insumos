/**
 * Datos de alertas y reportes. Funciones puras: las usan la pantalla, el panel,
 * el Excel y el PDF, así todos muestran las mismas cifras.
 */
import { daysUntil, expiryBucket, isBelowMin } from "@/lib/inventario/vencimiento";
import { CATEGORY_LABEL } from "@/lib/labels";

export type LotRow = {
  lotId: string;
  lotCode: string;
  expiresAt: Date | null;
  quantity: number;
  unitCostCents: number;
  supplyId: string;
  supplyName: string;
  unit: string;
  warehouseId: string;
  warehouseName: string;
};

// ---------------------------------------------------------------------
//  Alertas
// ---------------------------------------------------------------------

export type AlertBucket = "VENCIDO" | "30" | "60" | "90";

/** Lotes vencidos o que vencen en los próximos 90 días, del más urgente al menos. */
export function expiryAlerts(lots: readonly LotRow[], today: string) {
  const rows = lots
    .filter((l) => l.quantity > 0 && l.expiresAt)
    .map((l) => ({ ...l, bucket: expiryBucket(l.expiresAt, today), days: daysUntil(l.expiresAt!, today), valueCents: l.quantity * l.unitCostCents }))
    .filter((l): l is typeof l & { bucket: AlertBucket } => l.bucket !== "OK" && l.bucket !== "SIN")
    .sort((a, b) => a.days - b.days || a.supplyName.localeCompare(b.supplyName, "es"));
  const counts: Record<AlertBucket, number> = { VENCIDO: 0, "30": 0, "60": 0, "90": 0 };
  for (const r of rows) counts[r.bucket] += 1;
  return { rows, counts };
}

export type SupplyTotal = { id: string; code: string; name: string; unit: string; minStock: number; total: number; active: boolean };

/** Insumos activos en su stock mínimo o por debajo, del que más falta al que menos. */
export function minStockAlerts(supplies: readonly SupplyTotal[]) {
  return supplies
    .filter((s) => s.active && isBelowMin(s.total, s.minStock))
    .map((s) => ({ ...s, missing: s.minStock - s.total }))
    .sort((a, b) => b.missing - a.missing || a.name.localeCompare(b.name, "es"));
}

// ---------------------------------------------------------------------
//  Consumo (salidas por ficha)
// ---------------------------------------------------------------------

export type ConsumptionMov = {
  quantity: number; // negativo (salida)
  unitCostCents: number;
  supplyId: string;
  supplyName: string;
  unit: string;
  category: string;
  practice: string | null;
  teacher: string | null;
  subject: string | null;
  dispatchId: string;
};

export type ConsumptionKey = "practice" | "teacher" | "subject" | "category" | "supply";

const SIN: Record<ConsumptionKey, string> = {
  practice: "Sin práctica",
  teacher: "Sin docente",
  subject: "Sin materia",
  category: "Sin categoría",
  supply: "Sin insumo",
};

function keyOf(m: ConsumptionMov, key: ConsumptionKey): string | null {
  if (key === "category") return CATEGORY_LABEL[m.category] ?? m.category;
  if (key === "supply") return m.supplyName;
  return m[key];
}

export type ConsumptionRow = { key: string; quantity: number; valueCents: number; dispatches: number };

/**
 * Consumo agrupado: cantidad entregada, valor al costo de cada lote y número
 * de fichas. Por nombre (los "Sin …" al final) o por valor.
 */
export function consumptionBy(movs: readonly ConsumptionMov[], key: ConsumptionKey, orden: "nombre" | "valor" = "nombre"): ConsumptionRow[] {
  const groups = new Map<string, { quantity: number; valueCents: number; dispatches: Set<string> }>();
  for (const m of movs) {
    const k = keyOf(m, key) ?? SIN[key];
    const g = groups.get(k) ?? { quantity: 0, valueCents: 0, dispatches: new Set<string>() };
    g.quantity += -m.quantity;
    g.valueCents += -m.quantity * m.unitCostCents;
    g.dispatches.add(m.dispatchId);
    groups.set(k, g);
  }
  const rows = [...groups].map(([k, g]) => ({ key: k, quantity: g.quantity, valueCents: g.valueCents, dispatches: g.dispatches.size }));
  const sinUltimo = (a: ConsumptionRow, b: ConsumptionRow) => Number(a.key === SIN[key]) - Number(b.key === SIN[key]);
  return rows.sort((a, b) =>
    orden === "valor" ? b.valueCents - a.valueCents || a.key.localeCompare(b.key, "es") : sinUltimo(a, b) || a.key.localeCompare(b.key, "es"),
  );
}

// ---------------------------------------------------------------------
//  Existencias valorizadas
// ---------------------------------------------------------------------

/** Existencias por almacén e insumo, valorizadas por lote. */
export function stockSummary(lots: readonly LotRow[]) {
  const groups = new Map<string, { warehouseName: string; supplyId: string; supplyName: string; unit: string; quantity: number; valueCents: number; lots: number }>();
  for (const l of lots) {
    if (l.quantity <= 0) continue;
    const k = `${l.warehouseId}|${l.supplyId}`;
    const g = groups.get(k) ?? { warehouseName: l.warehouseName, supplyId: l.supplyId, supplyName: l.supplyName, unit: l.unit, quantity: 0, valueCents: 0, lots: 0 };
    g.quantity += l.quantity;
    g.valueCents += l.quantity * l.unitCostCents;
    g.lots += 1;
    groups.set(k, g);
  }
  const rows = [...groups.values()].sort(
    (a, b) => a.warehouseName.localeCompare(b.warehouseName, "es") || a.supplyName.localeCompare(b.supplyName, "es"),
  );
  return { rows, totalCents: rows.reduce((s, r) => s + r.valueCents, 0) };
}
