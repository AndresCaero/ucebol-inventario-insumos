import { describe, expect, it } from "vitest";
import { consumptionBy, expiryAlerts, minStockAlerts, stockSummary } from "./build";

const d = (day: string) => new Date(`${day}T12:00:00-04:00`);
const HOY = "2026-12-02";

const lote = (id: string, vence: string | null, quantity = 5) => ({
  lotId: id,
  lotCode: id,
  expiresAt: vence ? d(vence) : null,
  quantity,
  unitCostCents: 100,
  supplyId: "S",
  supplyName: "Insumo",
  unit: "unidad",
  warehouseId: "PB",
  warehouseName: "Insumos Planta Baja",
});

describe("expiryAlerts", () => {
  it("lista vencidos y lo que vence en 90 días, del más urgente al menos, con conteo por grupo", () => {
    const r = expiryAlerts(
      [lote("OK", "2027-06-20"), lote("V60", "2027-01-16"), lote("VENC", "2026-11-30"), lote("V30", "2026-12-12"), lote("V90", "2027-02-20"), lote("SIN", null)],
      HOY,
    );
    expect(r.rows.map((x) => x.lotId)).toEqual(["VENC", "V30", "V60", "V90"]);
    expect(r.rows.map((x) => x.days)).toEqual([-2, 10, 45, 80]);
    expect(r.counts).toEqual({ VENCIDO: 1, "30": 1, "60": 1, "90": 1 });
    expect(r.rows[0].valueCents).toBe(500);
  });

  it("ignora lotes sin existencia", () => {
    expect(expiryAlerts([lote("X", "2026-12-05", 0)], HOY).rows).toEqual([]);
  });
});

describe("minStockAlerts", () => {
  it("avisa los insumos activos en el mínimo o por debajo, del más crítico al menos", () => {
    const r = minStockAlerts([
      { id: "A", code: "A", name: "Guantes", unit: "caja", minStock: 10, total: 9, active: true },
      { id: "B", code: "B", name: "Gasa", unit: "sobre", minStock: 50, total: 0, active: true },
      { id: "C", code: "C", name: "Algodón", unit: "rollo", minStock: 4, total: 30, active: true },
      { id: "D", code: "D", name: "De baja", unit: "u", minStock: 5, total: 0, active: false },
      { id: "E", code: "E", name: "Sin mínimo", unit: "u", minStock: 0, total: 0, active: true },
    ]);
    expect(r.map((x) => x.id)).toEqual(["B", "A"]);
    expect(r[1].missing).toBe(1);
  });
});

describe("consumptionBy", () => {
  const movs = [
    { quantity: -3, unitCostCents: 200, supplyId: "R", supplyName: "Resina", unit: "jeringa", category: "ODONTOLOGICO", practice: "Restauración", teacher: "Dra. Rojas", subject: "Operatoria", dispatchId: "s1" },
    { quantity: -2, unitCostCents: 250, supplyId: "R", supplyName: "Resina", unit: "jeringa", category: "ODONTOLOGICO", practice: "Restauración", teacher: "Dr. Suárez", subject: "Operatoria", dispatchId: "s2" },
    { quantity: -1, unitCostCents: 1000, supplyId: "G", supplyName: "Guantes", unit: "caja", category: "MEDICO", practice: null, teacher: null, subject: null, dispatchId: "s3" },
  ];

  it("agrupa por práctica con cantidades, valor y número de fichas", () => {
    const r = consumptionBy(movs, "practice");
    expect(r).toEqual([
      { key: "Restauración", quantity: 5, valueCents: 1100, dispatches: 2 },
      { key: "Sin práctica", quantity: 1, valueCents: 1000, dispatches: 1 },
    ]);
  });

  it("agrupa por docente y deja al final los que no tienen", () => {
    expect(consumptionBy(movs, "teacher").map((r) => r.key)).toEqual(["Dr. Suárez", "Dra. Rojas", "Sin docente"]);
  });

  it("agrupa por insumo", () => {
    const r = consumptionBy(movs, "supply");
    expect(r.find((x) => x.key === "Resina")?.quantity).toBe(5);
  });

  it("ordena por valor de mayor a menor cuando se pide", () => {
    expect(consumptionBy(movs, "category", "valor").map((r) => r.key)).toEqual(["Odontológico", "Médico"]);
  });
});

describe("stockSummary", () => {
  it("suma por almacén e insumo y valoriza por lote", () => {
    const r = stockSummary([lote("A", "2027-01-01", 10), { ...lote("B", "2027-02-01", 5), unitCostCents: 300 }]);
    expect(r.rows).toHaveLength(1);
    expect(r.rows[0]).toMatchObject({ quantity: 15, valueCents: 2500, lots: 2 });
    expect(r.totalCents).toBe(2500);
  });
});
