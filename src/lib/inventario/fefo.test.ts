import { describe, expect, it } from "vitest";
import { allocateFefo, allocateLines, InventoryError, isExpired, mergeLines, type LotStock } from "./fefo";

// Fechas guardadas al mediodía de La Paz, como en la base.
const d = (day: string) => new Date(`${day}T12:00:00-04:00`);
const HOY = "2026-12-02";

function lot(id: string, quantity: number, expires: string | null, received = "2026-11-01"): LotStock {
  return { lotId: id, quantity, expiresAt: expires ? d(expires) : null, receivedAt: d(received) };
}

describe("allocateFefo", () => {
  it("descuenta primero el lote que vence antes, aunque haya entrado después", () => {
    const lots = [lot("A", 10, "2027-03-01", "2026-10-01"), lot("B", 10, "2026-12-20", "2026-11-15")];
    expect(allocateFefo(lots, 4, HOY)).toEqual([{ lotId: "B", quantity: 4 }]);
  });

  it("cruza lotes cuando el primero no alcanza", () => {
    const lots = [lot("A", 10, "2027-03-01"), lot("B", 10, "2027-01-15")];
    expect(allocateFefo(lots, 15, HOY)).toEqual([
      { lotId: "B", quantity: 10 },
      { lotId: "A", quantity: 5 },
    ]);
  });

  it("deja al final los lotes sin vencimiento", () => {
    const lots = [lot("SIN", 50, null), lot("A", 3, "2028-01-01")];
    expect(allocateFefo(lots, 5, HOY)).toEqual([
      { lotId: "A", quantity: 3 },
      { lotId: "SIN", quantity: 2 },
    ]);
  });

  it("con el mismo vencimiento, sale primero el que ingresó antes", () => {
    const lots = [lot("NUEVO", 5, "2027-05-01", "2026-11-20"), lot("VIEJO", 5, "2027-05-01", "2026-09-01")];
    expect(allocateFefo(lots, 6, HOY)).toEqual([
      { lotId: "VIEJO", quantity: 5 },
      { lotId: "NUEVO", quantity: 1 },
    ]);
  });

  it("con el mismo vencimiento y la misma fecha de ingreso, desempata por id (resultado estable)", () => {
    const lots = [lot("b", 1, "2027-05-01"), lot("a", 1, "2027-05-01")];
    expect(allocateFefo(lots, 1, HOY)).toEqual([{ lotId: "a", quantity: 1 }]);
  });

  it("no entrega lotes vencidos", () => {
    const lots = [lot("VENCIDO", 10, "2026-12-01"), lot("BUENO", 10, "2027-02-01")];
    expect(allocateFefo(lots, 2, HOY)).toEqual([{ lotId: "BUENO", quantity: 2 }]);
  });

  it("un lote que vence hoy todavía se puede entregar", () => {
    const lots = [lot("HOY", 1, HOY), lot("LUEGO", 5, "2027-02-01")];
    expect(allocateFefo(lots, 2, HOY)).toEqual([
      { lotId: "HOY", quantity: 1 },
      { lotId: "LUEGO", quantity: 1 },
    ]);
  });

  it("ignora lotes sin existencia", () => {
    const lots = [lot("VACIO", 0, "2026-12-10"), lot("A", 3, "2027-01-01")];
    expect(allocateFefo(lots, 3, HOY)).toEqual([{ lotId: "A", quantity: 3 }]);
  });

  it("no alcanza: avisa cuánto hay disponible (sin contar vencidos)", () => {
    const lots = [lot("A", 8, "2027-01-01"), lot("VENCIDO", 100, "2026-01-01")];
    expect(() => allocateFefo(lots, 9, HOY)).toThrow(InventoryError);
    expect(() => allocateFefo(lots, 9, HOY)).toThrow(/hay 8/);
  });

  it("menciona los vencidos cuando hay pero no se pueden entregar", () => {
    const lots = [lot("VENCIDO", 5, "2026-11-30")];
    expect(() => allocateFefo(lots, 1, HOY)).toThrow(/vencid/);
  });

  it.each([0, -1, 1.5, Number.NaN])("rechaza la cantidad %s", (q) => {
    expect(() => allocateFefo([lot("A", 10, "2027-01-01")], q, HOY)).toThrow(InventoryError);
  });

  it("no modifica la lista recibida", () => {
    const lots = [lot("A", 10, "2027-03-01"), lot("B", 10, "2027-01-15")];
    const copia = structuredClone(lots);
    allocateFefo(lots, 12, HOY);
    expect(lots).toEqual(copia);
  });
});

describe("isExpired", () => {
  it("compara por día de La Paz, no por hora", () => {
    // 2026-12-02 a las 23:30 de La Paz ya es 2026-12-03 en UTC.
    const noche = new Date("2026-12-02T23:30:00-04:00");
    expect(isExpired(noche, "2026-12-02")).toBe(false);
    expect(isExpired(noche, "2026-12-03")).toBe(true);
  });

  it("sin vencimiento nunca vence", () => {
    expect(isExpired(null, "2099-01-01")).toBe(false);
  });
});

describe("mergeLines", () => {
  it("suma las líneas repetidas del mismo insumo y conserva el orden", () => {
    expect(
      mergeLines([
        { supplyId: "X", quantity: 2 },
        { supplyId: "Y", quantity: 1 },
        { supplyId: "X", quantity: 3 },
      ]),
    ).toEqual([
      { supplyId: "X", quantity: 5 },
      { supplyId: "Y", quantity: 1 },
    ]);
  });
});

describe("allocateLines", () => {
  it("asigna cada insumo con sus propios lotes", () => {
    const lotsBySupply = new Map([
      ["GUANTES", [lot("G1", 100, "2027-06-01"), lot("G2", 50, "2027-01-01")]],
      ["ALGODON", [lot("A1", 10, null)]],
    ]);
    const r = allocateLines(
      [
        { supplyId: "GUANTES", quantity: 60 },
        { supplyId: "ALGODON", quantity: 2 },
      ],
      lotsBySupply,
      HOY,
    );
    expect(r).toEqual([
      {
        supplyId: "GUANTES",
        quantity: 60,
        allocations: [
          { lotId: "G2", quantity: 50 },
          { lotId: "G1", quantity: 10 },
        ],
      },
      { supplyId: "ALGODON", quantity: 2, allocations: [{ lotId: "A1", quantity: 2 }] },
    ]);
  });

  it("usa el nombre del insumo en el mensaje cuando no alcanza", () => {
    const lotsBySupply = new Map([["GUANTES", [lot("G1", 1, "2027-06-01")]]]);
    expect(() =>
      allocateLines([{ supplyId: "GUANTES", quantity: 2 }], lotsBySupply, HOY, (id) => (id === "GUANTES" ? "Guantes de látex M" : id)),
    ).toThrow(/Guantes de látex M/);
  });

  it("un insumo sin lotes en el almacén no alcanza", () => {
    expect(() => allocateLines([{ supplyId: "X", quantity: 1 }], new Map(), HOY)).toThrow(/hay 0/);
  });
});
