/**
 * Reglas puras de ajustes de inventario y traslados (ADR-0002). Un ajuste no
 * borra nada: deja en el kardex la diferencia entre lo que había y lo que hay.
 */
import type { AdjustmentReason } from "@/generated/prisma/enums";
import { InventoryError } from "./fefo";

export type AdjustmentInputLine = { lotId: string; supplyId: string; systemQuantity: number; countedQuantity: number };
export type BuiltAdjustmentLine = AdjustmentInputLine & { delta: number };

/**
 * Arma las líneas de un ajuste. En un conteo físico se guardan todos los lotes
 * contados (aunque no cambien: deja constancia); en merma y baja por
 * vencimiento solo se puede bajar y se guardan solo los lotes que cambian.
 */
export function buildAdjustment(lines: readonly AdjustmentInputLine[], reason: AdjustmentReason): BuiltAdjustmentLine[] {
  if (lines.length === 0) throw new InventoryError("Elija al menos un lote para el ajuste.");
  const seen = new Set<string>();
  const built = lines.map((l) => {
    if (seen.has(l.lotId)) throw new InventoryError("Un mismo lote aparece dos veces en el ajuste.");
    seen.add(l.lotId);
    if (!Number.isSafeInteger(l.countedQuantity) || l.countedQuantity < 0) {
      throw new InventoryError("La cantidad contada debe ser un número entero, 0 o mayor.");
    }
    const delta = l.countedQuantity - l.systemQuantity;
    if ((reason === "VENCIDO" || reason === "MERMA") && delta > 0) {
      throw new InventoryError("En una merma o baja por vencimiento la cantidad solo puede bajar.");
    }
    return { ...l, delta };
  });

  if (reason === "CONTEO") return built;
  const changed = built.filter((l) => l.delta !== 0);
  if (changed.length === 0) throw new InventoryError("El ajuste no cambia ninguna cantidad.");
  return changed;
}

export function assertTransfer(fromWarehouseId: string, toWarehouseId: string): void {
  if (fromWarehouseId === toWarehouseId) throw new InventoryError("El almacén de destino debe ser distinto del de origen.");
}
