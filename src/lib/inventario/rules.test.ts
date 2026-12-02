import { describe, expect, it } from "vitest";
import { InventoryError } from "./fefo";
import { buildPurchase, normalizeLotCode, normalizeTicket, stockValueCents, type SupplyRef } from "./rules";

const d = (day: string) => new Date(`${day}T12:00:00-04:00`);

const SUPPLIES = new Map<string, SupplyRef>([
  ["GUANTES", { id: "GUANTES", name: "Guantes de nitrilo M", active: true, tracksExpiry: true }],
  ["ESPEJO", { id: "ESPEJO", name: "Espejo bucal N.º 5", active: true, tracksExpiry: false }],
  ["VIEJO", { id: "VIEJO", name: "Insumo dado de baja", active: false, tracksExpiry: true }],
]);

describe("buildPurchase", () => {
  it("calcula subtotales y total en centavos", () => {
    const r = buildPurchase(
      [
        { supplyId: "GUANTES", lotCode: "l2405", expiresAt: d("2027-06-30"), quantity: 20, unitCostCents: 8500 },
        { supplyId: "ESPEJO", lotCode: "", expiresAt: null, quantity: 3, unitCostCents: 1050 },
      ],
      SUPPLIES,
      "2026-12-02",
    );
    expect(r.totalCents).toBe(173_150);
    expect(r.lines.map((l) => l.subtotalCents)).toEqual([170_000, 3_150]);
    expect(r.lines[0].lotCode).toBe("L2405");
    expect(r.lines[1].lotCode).toBe("S/L");
  });

  it("exige vencimiento a los insumos que vencen", () => {
    expect(() =>
      buildPurchase([{ supplyId: "GUANTES", lotCode: "A", expiresAt: null, quantity: 1, unitCostCents: 100 }], SUPPLIES, "2026-12-02"),
    ).toThrow(/vencimiento de «Guantes de nitrilo M»/);
  });

  it("al instrumental sin vencimiento no le guarda fecha aunque la escriban", () => {
    const r = buildPurchase(
      [{ supplyId: "ESPEJO", lotCode: "X", expiresAt: d("2030-01-01"), quantity: 1, unitCostCents: 100 }],
      SUPPLIES,
      "2026-12-02",
    );
    expect(r.lines[0].expiresAt).toBeNull();
  });

  it("rechaza un lote que ya venció a la fecha de compra", () => {
    expect(() =>
      buildPurchase(
        [{ supplyId: "GUANTES", lotCode: "A", expiresAt: d("2026-12-01"), quantity: 1, unitCostCents: 100 }],
        SUPPLIES,
        "2026-12-02",
      ),
    ).toThrow(/ya estaba vencido/);
  });

  it("acepta un lote que vence el mismo día de la compra", () => {
    expect(() =>
      buildPurchase(
        [{ supplyId: "GUANTES", lotCode: "A", expiresAt: d("2026-12-02"), quantity: 1, unitCostCents: 100 }],
        SUPPLIES,
        "2026-12-02",
      ),
    ).not.toThrow();
  });

  it("rechaza insumos inactivos o que no existen", () => {
    expect(() =>
      buildPurchase([{ supplyId: "VIEJO", lotCode: "A", expiresAt: d("2027-01-01"), quantity: 1, unitCostCents: 1 }], SUPPLIES, "2026-12-02"),
    ).toThrow(/inactivo/);
    expect(() =>
      buildPurchase([{ supplyId: "NADA", lotCode: "A", expiresAt: null, quantity: 1, unitCostCents: 1 }], SUPPLIES, "2026-12-02"),
    ).toThrow(InventoryError);
  });

  it("rechaza cantidades no enteras y costos negativos", () => {
    const base = { supplyId: "ESPEJO", lotCode: "A", expiresAt: null };
    expect(() => buildPurchase([{ ...base, quantity: 0, unitCostCents: 1 }], SUPPLIES, "2026-12-02")).toThrow(InventoryError);
    expect(() => buildPurchase([{ ...base, quantity: 2.5, unitCostCents: 1 }], SUPPLIES, "2026-12-02")).toThrow(InventoryError);
    expect(() => buildPurchase([{ ...base, quantity: 1, unitCostCents: -1 }], SUPPLIES, "2026-12-02")).toThrow(InventoryError);
  });

  it("exige al menos una línea", () => {
    expect(() => buildPurchase([], SUPPLIES, "2026-12-02")).toThrow(/al menos un insumo/);
  });
});

describe("normalizeLotCode", () => {
  it("recorta, pasa a mayúsculas y usa S/L si está vacío", () => {
    expect(normalizeLotCode("  ab-12 ")).toBe("AB-12");
    expect(normalizeLotCode("   ")).toBe("S/L");
  });
});

describe("normalizeTicket", () => {
  it("quita espacios y ceros a la izquierda para que la misma ficha no se cargue dos veces con otro formato", () => {
    expect(normalizeTicket(" 004512 ")).toBe("4512");
    expect(normalizeTicket("a-0012")).toBe("A-0012");
    expect(normalizeTicket("12 345")).toBe("12345");
  });

  it("rechaza una ficha vacía o con símbolos raros", () => {
    expect(() => normalizeTicket("  ")).toThrow(InventoryError);
    expect(() => normalizeTicket("12;DROP")).toThrow(InventoryError);
  });

  it("la ficha 0 sigue siendo 0", () => {
    expect(normalizeTicket("000")).toBe("0");
  });
});

describe("stockValueCents", () => {
  it("valoriza cada lote a su costo", () => {
    expect(
      stockValueCents([
        { quantity: 10, unitCostCents: 8500 },
        { quantity: 3, unitCostCents: 9000 },
      ]),
    ).toBe(112_000);
  });
});
