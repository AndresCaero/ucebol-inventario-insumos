import { describe, expect, it } from "vitest";
import { assertTransfer, buildAdjustment } from "./ajustes";
import { InventoryError } from "./fefo";

const l = (lotId: string, systemQuantity: number, countedQuantity: number) => ({ lotId, supplyId: "S", systemQuantity, countedQuantity });

describe("buildAdjustment", () => {
  it("calcula la diferencia de cada lote (contado − sistema)", () => {
    const r = buildAdjustment([l("A", 20, 18), l("B", 5, 6), l("C", 3, 3)], "CONTEO");
    expect(r.map((x) => x.delta)).toEqual([-2, 1, 0]);
    expect(r).toHaveLength(3);
  });

  it("un conteo sin diferencias se registra igual (deja constancia)", () => {
    const r = buildAdjustment([l("A", 4, 4)], "CONTEO");
    expect(r).toEqual([{ lotId: "A", supplyId: "S", systemQuantity: 4, countedQuantity: 4, delta: 0 }]);
  });

  it("merma o vencido sin cambios no tiene sentido", () => {
    expect(() => buildAdjustment([l("A", 4, 4)], "MERMA")).toThrow(/no cambia/);
  });

  it("en merma y baja por vencimiento solo se puede bajar", () => {
    expect(() => buildAdjustment([l("A", 5, 7)], "VENCIDO")).toThrow(/solo puede bajar/);
    expect(() => buildAdjustment([l("A", 5, 7)], "MERMA")).toThrow(/solo puede bajar/);
    expect(buildAdjustment([l("A", 5, 0)], "VENCIDO")[0].delta).toBe(-5);
  });

  it("en merma y vencido solo guarda los lotes que cambian", () => {
    expect(buildAdjustment([l("A", 5, 0), l("B", 2, 2)], "VENCIDO").map((x) => x.lotId)).toEqual(["A"]);
  });

  it("rechaza contados negativos o con decimales", () => {
    expect(() => buildAdjustment([l("A", 5, -1)], "CONTEO")).toThrow(InventoryError);
    expect(() => buildAdjustment([l("A", 5, 2.5)], "CONTEO")).toThrow(InventoryError);
  });

  it("no acepta el mismo lote dos veces", () => {
    expect(() => buildAdjustment([l("A", 5, 4), l("A", 5, 3)], "CONTEO")).toThrow(/dos veces/);
  });

  it("necesita al menos un lote", () => {
    expect(() => buildAdjustment([], "CONTEO")).toThrow(/al menos un lote/);
  });
});

describe("assertTransfer", () => {
  it("origen y destino deben ser distintos", () => {
    expect(() => assertTransfer("PB", "PB")).toThrow(/distinto/);
    expect(() => assertTransfer("PB", "P1")).not.toThrow();
  });
});
