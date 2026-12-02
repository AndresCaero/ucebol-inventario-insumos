import { describe, expect, it } from "vitest";
import { InventoryError } from "./fefo";
import { assertTicketDates, costLines, ticketWarning } from "./salidas";

describe("costLines", () => {
  it("valoriza cada línea con el costo de los lotes que descontó", () => {
    const costOf = new Map([
      ["A", 200],
      ["B", 300],
      ["C", 1000],
    ]);
    const r = costLines(
      [
        {
          supplyId: "X",
          quantity: 15,
          allocations: [
            { lotId: "A", quantity: 10 },
            { lotId: "B", quantity: 5 },
          ],
        },
        { supplyId: "Y", quantity: 1, allocations: [{ lotId: "C", quantity: 1 }] },
      ],
      costOf,
    );
    expect(r.lines.map((l) => l.costCents)).toEqual([3500, 1000]);
    expect(r.totalCents).toBe(4500);
    expect(r.lines[0].allocations[1]).toEqual({ lotId: "B", quantity: 5, unitCostCents: 300 });
  });

  it("falla si falta el costo de un lote (no debería pasar)", () => {
    expect(() => costLines([{ supplyId: "X", quantity: 1, allocations: [{ lotId: "Z", quantity: 1 }] }], new Map())).toThrow(
      InventoryError,
    );
  });
});

describe("assertTicketDates", () => {
  it("la ficha puede ser del mismo día o anterior a la entrega", () => {
    expect(() => assertTicketDates("2026-12-02", "2026-12-02")).not.toThrow();
    expect(() => assertTicketDates("2026-11-28", "2026-12-02")).not.toThrow();
  });

  it("una ficha posterior a la entrega es un error de tipeo", () => {
    expect(() => assertTicketDates("2026-12-03", "2026-12-02")).toThrow(/posterior/);
  });

  it("avisa si la ficha es muy vieja (más de 90 días)", () => {
    expect(() => assertTicketDates("2026-08-01", "2026-12-02")).toThrow(/más de 90 días/);
  });
});

describe("ticketWarning", () => {
  const existentes = [
    { id: "s18", number: 18, warehouseId: "PB", warehouseName: "Insumos Planta Baja", date: new Date("2026-12-01T15:00:00Z") },
    { id: "s9", number: 9, warehouseId: "P1", warehouseName: "Insumos 1er Piso", date: new Date("2026-11-20T15:00:00Z") },
  ];

  it("marca como repetida la ficha del mismo almacén", () => {
    const w = ticketWarning(existentes, "PB");
    expect(w.duplicate?.number).toBe(18);
    expect(w.elsewhere.map((e) => e.number)).toEqual([9]);
  });

  it("en otro almacén es solo un aviso", () => {
    const w = ticketWarning(existentes, "GEN");
    expect(w.duplicate).toBeNull();
    expect(w.elsewhere).toHaveLength(2);
  });

  it("ficha nueva: sin avisos", () => {
    expect(ticketWarning([], "PB")).toEqual({ duplicate: null, elsewhere: [] });
  });
});
