import { describe, expect, it } from "vitest";
import { reconcile, withRunningBalance } from "./kardex";

describe("withRunningBalance", () => {
  it("acumula el saldo en el orden de registro", () => {
    const r = withRunningBalance([
      { id: 1, quantity: 20, unitCostCents: 100 },
      { id: 2, quantity: -5, unitCostCents: 100 },
      { id: 3, quantity: -3, unitCostCents: 100 },
    ]);
    expect(r.map((m) => m.balance)).toEqual([20, 15, 12]);
    expect(r.map((m) => m.valueCents)).toEqual([2000, -500, -300]);
  });

  it("parte de un saldo inicial (movimientos anteriores al período)", () => {
    expect(withRunningBalance([{ id: 9, quantity: -2, unitCostCents: 50 }], 10)[0].balance).toBe(8);
  });

  it("ordena por id aunque lleguen desordenados", () => {
    const r = withRunningBalance([
      { id: 3, quantity: -1, unitCostCents: 1 },
      { id: 1, quantity: 5, unitCostCents: 1 },
    ]);
    expect(r.map((m) => m.id)).toEqual([1, 3]);
    expect(r.map((m) => m.balance)).toEqual([5, 4]);
  });
});

describe("reconcile", () => {
  it("sin diferencias cuando existencias y kardex coinciden", () => {
    expect(
      reconcile(
        [{ lotId: "A", warehouseId: "PB", quantity: 12 }],
        [{ lotId: "A", warehouseId: "PB", quantity: 12 }],
      ),
    ).toEqual([]);
  });

  it("encuentra lotes que no cuadran, en los dos sentidos", () => {
    const r = reconcile(
      [
        { lotId: "A", warehouseId: "PB", quantity: 10 },
        { lotId: "B", warehouseId: "PB", quantity: 3 },
      ],
      [
        { lotId: "A", warehouseId: "PB", quantity: 12 },
        { lotId: "C", warehouseId: "P1", quantity: 4 },
      ],
    );
    expect(r).toEqual([
      { lotId: "A", warehouseId: "PB", stock: 10, kardex: 12 },
      { lotId: "B", warehouseId: "PB", stock: 3, kardex: 0 },
      { lotId: "C", warehouseId: "P1", stock: 0, kardex: 4 },
    ]);
  });

  it("una existencia en 0 sin movimientos no es diferencia", () => {
    expect(reconcile([{ lotId: "A", warehouseId: "PB", quantity: 0 }], [])).toEqual([]);
  });
});
