/**
 * Kardex: saldo corrido y cuadre de existencias contra la bitácora (ADR-0002).
 * El kardex es la fuente de verdad; la tabla de existencias se verifica contra él.
 */

export type KardexRow = { id: number; quantity: number; unitCostCents: number };

/** Agrega el saldo (cantidad) y el valor de cada movimiento, en orden de registro. */
export function withRunningBalance<T extends KardexRow>(rows: readonly T[], opening = 0) {
  let balance = opening;
  return [...rows]
    .sort((a, b) => a.id - b.id)
    .map((r) => {
      balance += r.quantity;
      return { ...r, balance, valueCents: r.quantity * r.unitCostCents };
    });
}

export type LotQty = { lotId: string; warehouseId: string; quantity: number };
export type Difference = { lotId: string; warehouseId: string; stock: number; kardex: number };

/**
 * Compara las existencias con la suma del kardex por lote y almacén. Devuelve
 * solo las diferencias (lista vacía = cuadra).
 */
export function reconcile(stock: readonly LotQty[], kardex: readonly LotQty[]): Difference[] {
  const key = (r: LotQty) => `${r.lotId}|${r.warehouseId}`;
  const all = new Map<string, Difference>();
  for (const s of stock) all.set(key(s), { lotId: s.lotId, warehouseId: s.warehouseId, stock: s.quantity, kardex: 0 });
  for (const k of kardex) {
    const d = all.get(key(k)) ?? { lotId: k.lotId, warehouseId: k.warehouseId, stock: 0, kardex: 0 };
    d.kardex += k.quantity;
    all.set(key(k), d);
  }
  return [...all.values()].filter((d) => d.stock !== d.kardex);
}
