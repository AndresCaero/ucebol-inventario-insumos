/**
 * Reglas puras de las salidas por ficha de caja (ADR-0002).
 */
import { lineSubtotalCents, sumCents } from "@/lib/money";
import { InventoryError, type LineAllocation } from "./fefo";
import { daysUntil } from "./vencimiento";

/** Una ficha con más de estos días de antigüedad se rechaza (probable error de tipeo). */
export const MAX_TICKET_AGE_DAYS = 90;

export type CostedAllocation = { lotId: string; quantity: number; unitCostCents: number };
export type CostedLine = { supplyId: string; quantity: number; costCents: number; allocations: CostedAllocation[] };

/** Valoriza cada línea con el costo de los lotes que descontó (valorización por lote). */
export function costLines(lines: readonly LineAllocation[], costOf: ReadonlyMap<string, number>) {
  const costed: CostedLine[] = lines.map((l) => {
    const allocations = l.allocations.map((a) => {
      const unitCostCents = costOf.get(a.lotId);
      if (unitCostCents === undefined) throw new InventoryError("Falta el costo de un lote; vuelva a intentarlo.");
      return { ...a, unitCostCents };
    });
    return {
      supplyId: l.supplyId,
      quantity: l.quantity,
      allocations,
      costCents: sumCents(allocations.map((a) => lineSubtotalCents(a.quantity, a.unitCostCents))),
    };
  });
  return { lines: costed, totalCents: sumCents(costed.map((l) => l.costCents)) };
}

/** La ficha no puede ser posterior a la entrega ni de hace más de 90 días ("aaaa-mm-dd", La Paz). */
export function assertTicketDates(ticketDay: string, deliveryDay: string): void {
  if (ticketDay > deliveryDay) throw new InventoryError("La fecha de la ficha no puede ser posterior a la fecha de entrega.");
  const age = -daysUntil(new Date(`${ticketDay}T12:00:00-04:00`), deliveryDay);
  if (age > MAX_TICKET_AGE_DAYS) {
    throw new InventoryError(`La ficha tiene más de ${MAX_TICKET_AGE_DAYS} días: revise la fecha o consulte con caja.`);
  }
}

export type TicketUse = { id: string; number: number; warehouseId: string; warehouseName: string; date: Date };

/**
 * Aviso de ficha: en el mismo almacén es repetida (no se puede volver a
 * entregar); en otro almacén solo se avisa, porque una ficha puede incluir
 * insumos de los dos pisos.
 */
export function ticketWarning(uses: readonly TicketUse[], warehouseId: string) {
  return {
    duplicate: uses.find((u) => u.warehouseId === warehouseId) ?? null,
    elsewhere: uses.filter((u) => u.warehouseId !== warehouseId),
  };
}
