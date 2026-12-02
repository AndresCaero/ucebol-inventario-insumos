/**
 * Reglas puras de entradas, fichas y valorización (ADR-0002). El servicio las
 * usa antes de abrir la transacción; aquí no se toca la base.
 */
import { toLaPazDateString } from "@/lib/fechas";
import { lineSubtotalCents, sumCents } from "@/lib/money";
import { assertQuantity, InventoryError } from "./fefo";

export type SupplyRef = { id: string; name: string; active: boolean; tracksExpiry: boolean };

export type PurchaseLineInput = {
  supplyId: string;
  lotCode: string;
  expiresAt: Date | null;
  quantity: number;
  unitCostCents: number;
};

export type BuiltPurchaseLine = PurchaseLineInput & { subtotalCents: number };

/** Número de lote del fabricante en mayúsculas; "S/L" (sin lote) si viene vacío. */
export function normalizeLotCode(code: string): string {
  const c = code.trim().toUpperCase();
  return c || "S/L";
}

/**
 * Número de ficha de caja normalizado, para que "004512" y "4512" sean la
 * misma ficha. Admite letras, números, guion y barra.
 */
export function normalizeTicket(raw: string): string {
  const t = raw.replace(/\s+/g, "").toUpperCase();
  if (!t) throw new InventoryError("Escriba el número de la ficha de caja.");
  if (!/^[A-Z0-9/-]{1,30}$/.test(t)) {
    throw new InventoryError("El número de ficha solo puede tener letras, números, guion o barra (hasta 30).");
  }
  return /^\d+$/.test(t) ? t.replace(/^0+(?=\d)/, "") : t;
}

/**
 * Valida y arma las líneas de una compra. `purchaseDay` es la fecha de compra
 * ("aaaa-mm-dd", La Paz): un lote vencido a esa fecha no se acepta.
 */
export function buildPurchase(lines: readonly PurchaseLineInput[], supplies: ReadonlyMap<string, SupplyRef>, purchaseDay: string) {
  if (lines.length === 0) throw new InventoryError("Agregue al menos un insumo a la entrada.");

  const built: BuiltPurchaseLine[] = lines.map((l, i) => {
    const supply = supplies.get(l.supplyId);
    if (!supply) throw new InventoryError(`Línea ${i + 1}: el insumo no existe.`);
    if (!supply.active) throw new InventoryError(`El insumo «${supply.name}» está inactivo.`);
    assertQuantity(l.quantity, `La cantidad de «${supply.name}»`);
    if (!Number.isSafeInteger(l.unitCostCents) || l.unitCostCents < 0) {
      throw new InventoryError(`El costo de «${supply.name}» no puede ser negativo.`);
    }

    let expiresAt: Date | null = null;
    if (supply.tracksExpiry) {
      if (!l.expiresAt) throw new InventoryError(`Escriba la fecha de vencimiento de «${supply.name}».`);
      if (toLaPazDateString(l.expiresAt) < purchaseDay) {
        throw new InventoryError(`El lote de «${supply.name}» ya estaba vencido a la fecha de compra.`);
      }
      expiresAt = l.expiresAt;
    }

    return {
      supplyId: supply.id,
      lotCode: normalizeLotCode(l.lotCode),
      expiresAt,
      quantity: l.quantity,
      unitCostCents: l.unitCostCents,
      subtotalCents: lineSubtotalCents(l.quantity, l.unitCostCents),
    };
  });

  return { lines: built, totalCents: sumCents(built.map((l) => l.subtotalCents)) };
}

/** Valor de existencias valorizadas por lote: Σ cantidad × costo del lote. */
export function stockValueCents(rows: readonly { quantity: number; unitCostCents: number }[]): number {
  return sumCents(rows.map((r) => (r.quantity === 0 ? 0 : lineSubtotalCents(r.quantity, r.unitCostCents))));
}
