/**
 * FEFO (First Expired, First Out): qué lotes descontar en una salida (ADR-0002).
 *
 * Reglas:
 * - Primero el lote que vence antes; los lotes sin vencimiento, al final.
 * - Empate de vencimiento: el que ingresó antes; luego por id (resultado estable).
 * - Los lotes vencidos no se entregan (se dan de baja con un ajuste).
 *   Un lote que vence hoy todavía se entrega. Los días se cuentan en hora de La Paz.
 *
 * Funciones puras: el servicio las usa dentro de la transacción, con las
 * existencias ya bloqueadas.
 */
import { toLaPazDateString } from "@/lib/fechas";

export class InventoryError extends Error {}

export type LotStock = {
  lotId: string;
  quantity: number;
  expiresAt: Date | null;
  receivedAt: Date;
};

export type Allocation = { lotId: string; quantity: number };

export type LineRequest = { supplyId: string; quantity: number };

export type LineAllocation = LineRequest & { allocations: Allocation[] };

/** ¿El lote ya venció en el día `today` ("aaaa-mm-dd", La Paz)? Vencer hoy no cuenta como vencido. */
export function isExpired(expiresAt: Date | null, today: string): boolean {
  return expiresAt !== null && toLaPazDateString(expiresAt) < today;
}

export function assertQuantity(quantity: number, label = "La cantidad"): void {
  if (!Number.isSafeInteger(quantity) || quantity <= 0) {
    throw new InventoryError(`${label} debe ser un número entero mayor a 0.`);
  }
}

/** Orden FEFO. No modifica la lista recibida. */
export function sortFefo<T extends LotStock>(lots: readonly T[]): T[] {
  return [...lots].sort((a, b) => {
    if (a.expiresAt && b.expiresAt) {
      const diff = a.expiresAt.getTime() - b.expiresAt.getTime();
      if (diff !== 0) return diff;
    } else if (a.expiresAt || b.expiresAt) {
      return a.expiresAt ? -1 : 1; // sin vencimiento, al final
    }
    const received = a.receivedAt.getTime() - b.receivedAt.getTime();
    if (received !== 0) return received;
    return a.lotId < b.lotId ? -1 : a.lotId > b.lotId ? 1 : 0;
  });
}

/** Lotes que se pueden entregar hoy, en orden FEFO. */
export function deliverableLots<T extends LotStock>(lots: readonly T[], today: string): T[] {
  return sortFefo(lots.filter((l) => l.quantity > 0 && !isExpired(l.expiresAt, today)));
}

/**
 * Reparte `quantity` entre los lotes en orden FEFO. Si no alcanza, lanza
 * `InventoryError` diciendo cuánto hay (y si hay unidades vencidas).
 */
export function allocateFefo(lots: readonly LotStock[], quantity: number, today: string, name = "este insumo"): Allocation[] {
  assertQuantity(quantity);
  const usable = deliverableLots(lots, today);
  const available = usable.reduce((sum, l) => sum + l.quantity, 0);

  if (available < quantity) {
    const expired = lots.filter((l) => l.quantity > 0 && isExpired(l.expiresAt, today)).reduce((s, l) => s + l.quantity, 0);
    const extra = expired > 0 ? ` (además hay ${expired} vencidas, que no se pueden entregar)` : "";
    throw new InventoryError(`No alcanza ${name}: se piden ${quantity} y hay ${available}${extra}.`);
  }

  const allocations: Allocation[] = [];
  let pending = quantity;
  for (const l of usable) {
    if (pending === 0) break;
    const take = Math.min(l.quantity, pending);
    allocations.push({ lotId: l.lotId, quantity: take });
    pending -= take;
  }
  return allocations;
}

/** Suma las líneas repetidas del mismo insumo (conserva el orden de aparición). */
export function mergeLines(lines: readonly LineRequest[]): LineRequest[] {
  const merged = new Map<string, number>();
  for (const l of lines) {
    assertQuantity(l.quantity);
    merged.set(l.supplyId, (merged.get(l.supplyId) ?? 0) + l.quantity);
  }
  return [...merged].map(([supplyId, quantity]) => ({ supplyId, quantity }));
}

/** Asigna FEFO a varias líneas, cada insumo con sus propios lotes. */
export function allocateLines(
  lines: readonly LineRequest[],
  lotsBySupply: ReadonlyMap<string, readonly LotStock[]>,
  today: string,
  nameOf: (supplyId: string) => string = () => "este insumo",
): LineAllocation[] {
  return mergeLines(lines).map((l) => ({
    ...l,
    allocations: allocateFefo(lotsBySupply.get(l.supplyId) ?? [], l.quantity, today, nameOf(l.supplyId)),
  }));
}
