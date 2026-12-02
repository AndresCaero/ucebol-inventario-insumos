import "server-only";
import { prisma } from "@/lib/db";
import { dayRange, todayLaPaz } from "@/lib/fechas";
import { isExpired } from "@/lib/inventario/fefo";
import { reconcile, withRunningBalance } from "@/lib/inventario/kardex";
import { consumptionBy, expiryAlerts, minStockAlerts, stockSummary, type ConsumptionMov, type LotRow } from "@/lib/reports/build";

/** Almacenes en su orden; `soloActivos` para formularios. */
export function listWarehouses(soloActivos = false) {
  return prisma.warehouse.findMany({
    where: soloActivos ? { active: true } : undefined,
    orderBy: { sortOrder: "asc" },
    select: { id: true, code: true, name: true, active: true },
  });
}

/** Insumos para elegir en un formulario (activos, por categoría y nombre). */
export function supplyOptions() {
  return prisma.supply.findMany({
    where: { active: true },
    orderBy: [{ category: "asc" }, { name: "asc" }],
    select: { id: true, code: true, name: true, presentation: true, unit: true, category: true, tracksExpiry: true },
  });
}

export type SupplyOption = Awaited<ReturnType<typeof supplyOptions>>[number];

/** Catálogo completo con la existencia total en los almacenes activos. */
export async function supplyList() {
  const [supplies, totals] = await Promise.all([
    prisma.supply.findMany({ orderBy: [{ active: "desc" }, { category: "asc" }, { name: "asc" }] }),
    prisma.stock.groupBy({ by: ["supplyId"], where: { warehouse: { active: true } }, _sum: { quantity: true } }),
  ]);
  const totalOf = new Map(totals.map((t) => [t.supplyId, t._sum.quantity ?? 0]));
  return supplies.map((s) => ({ ...s, total: totalOf.get(s.id) ?? 0 }));
}

export async function purchaseFormOptions() {
  const [warehouses, suppliers, supplies] = await Promise.all([
    listWarehouses(true),
    prisma.supplier.findMany({ where: { active: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    supplyOptions(),
  ]);
  return { warehouses, suppliers, supplies };
}

export function listPurchases(desde: string, hasta: string) {
  return prisma.purchase.findMany({
    where: { date: dayRange(desde, hasta) },
    orderBy: [{ date: "desc" }, { number: "desc" }],
    include: {
      supplier: { select: { name: true } },
      warehouse: { select: { name: true } },
      _count: { select: { lines: true } },
    },
  });
}

export function purchaseDetail(id: string) {
  return prisma.purchase.findUnique({
    where: { id },
    include: {
      supplier: true,
      warehouse: true,
      createdBy: { select: { name: true } },
      lines: {
        orderBy: { id: "asc" },
        include: { supply: { select: { code: true, name: true, unit: true } }, lot: { select: { lotCode: true, expiresAt: true } } },
      },
    },
  });
}

/**
 * Existencias de un almacén por insumo, con sus lotes (solo lotes con
 * cantidad > 0). Ordenadas por categoría y nombre; los lotes, por vencimiento.
 */
export async function stockByWarehouse(warehouseId: string, q?: string) {
  const rows = await prisma.stock.findMany({
    where: {
      warehouseId,
      quantity: { gt: 0 },
      supply: q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { code: { contains: q, mode: "insensitive" } }] } : undefined,
    },
    include: {
      supply: { select: { id: true, code: true, name: true, unit: true, category: true, minStock: true, presentation: true } },
      lot: { select: { id: true, lotCode: true, expiresAt: true, unitCostCents: true, receivedAt: true } },
    },
  });

  type Row = (typeof rows)[number];
  const bySupply = new Map<string, { supply: Row["supply"]; lots: { lot: Row["lot"]; quantity: number }[] }>();
  for (const r of rows) {
    const entry = bySupply.get(r.supplyId) ?? { supply: r.supply, lots: [] };
    entry.lots.push({ lot: r.lot, quantity: r.quantity });
    bySupply.set(r.supplyId, entry);
  }
  const lotOrder = (e: Date | null) => (e ? e.getTime() : Number.MAX_SAFE_INTEGER);
  return [...bySupply.values()]
    .map((e) => ({ ...e, lots: e.lots.sort((a, b) => lotOrder(a.lot.expiresAt) - lotOrder(b.lot.expiresAt)) }))
    .sort((a, b) => a.supply.category.localeCompare(b.supply.category) || a.supply.name.localeCompare(b.supply.name, "es"));
}

// ---------------------------------------------------------------------
//  Salidas por ficha
// ---------------------------------------------------------------------

/**
 * Cantidad que se puede entregar hoy por almacén e insumo (sin lotes vencidos):
 * { [warehouseId]: { [supplyId]: cantidad } }.
 */
export async function deliverableByWarehouse(): Promise<Record<string, Record<string, number>>> {
  const hoy = todayLaPaz();
  const rows = await prisma.stock.findMany({
    where: { quantity: { gt: 0 }, warehouse: { active: true } },
    select: { warehouseId: true, supplyId: true, quantity: true, lot: { select: { expiresAt: true } } },
  });
  const out: Record<string, Record<string, number>> = {};
  for (const r of rows) {
    if (isExpired(r.lot.expiresAt, hoy)) continue;
    const w = (out[r.warehouseId] ??= {});
    w[r.supplyId] = (w[r.supplyId] ?? 0) + r.quantity;
  }
  return out;
}

export async function dispatchFormOptions() {
  const activos = { where: { active: true }, orderBy: { name: "asc" as const }, select: { id: true, name: true } };
  const [warehouses, supplies, practices, teachers, subjects, disponible] = await Promise.all([
    listWarehouses(true),
    supplyOptions(),
    prisma.practice.findMany(activos),
    prisma.teacher.findMany(activos),
    prisma.subject.findMany(activos),
    deliverableByWarehouse(),
  ]);
  return { warehouses, supplies, practices, teachers, subjects, disponible };
}

export function listDispatches(f: { desde: string; hasta: string; warehouseId?: string; ticket?: string }) {
  return prisma.dispatch.findMany({
    where: {
      date: f.ticket ? undefined : dayRange(f.desde, f.hasta),
      warehouseId: f.warehouseId,
      ticketNumber: f.ticket ? { contains: f.ticket } : undefined,
    },
    orderBy: [{ number: "desc" }],
    take: 500,
    include: {
      warehouse: { select: { name: true } },
      practice: { select: { name: true } },
      _count: { select: { lines: true } },
    },
  });
}

export function dispatchDetail(id: string) {
  return prisma.dispatch.findUnique({
    where: { id },
    include: {
      warehouse: true,
      practice: true,
      teacher: true,
      subject: true,
      createdBy: { select: { name: true } },
      lines: { orderBy: { id: "asc" }, include: { supply: { select: { id: true, code: true, name: true, unit: true } } } },
      movements: {
        orderBy: { id: "asc" },
        include: { lot: { select: { lotCode: true, expiresAt: true } } },
      },
    },
  });
}

// ---------------------------------------------------------------------
//  Kardex
// ---------------------------------------------------------------------

/**
 * Kardex de un insumo (en un almacén o en todos) dentro de un período, con el
 * saldo inicial (movimientos anteriores) y el saldo corrido.
 */
export async function kardexData(supplyId: string, warehouseId: string | undefined, desde: string, hasta: string) {
  const range = dayRange(desde, hasta);
  const base = { supplyId, warehouseId };
  const [anterior, movs] = await Promise.all([
    // Saldo inicial: todo lo registrado antes de este período (por orden de registro).
    prisma.movement.aggregate({ where: { ...base, date: { lt: range.gte } }, _sum: { quantity: true } }),
    prisma.movement.findMany({
      where: { ...base, date: range },
      orderBy: { id: "asc" },
      include: {
        lot: { select: { lotCode: true, expiresAt: true } },
        warehouse: { select: { name: true } },
        user: { select: { name: true } },
        purchase: { select: { id: true, number: true, supplier: { select: { name: true } } } },
        dispatch: { select: { id: true, number: true, ticketNumber: true, recipientName: true } },
        transfer: { select: { id: true, number: true } },
        adjustment: { select: { id: true, number: true, reason: true } },
      },
    }),
  ]);
  const opening = anterior._sum.quantity ?? 0;
  return { opening, rows: withRunningBalance(movs, opening) };
}

// ---------------------------------------------------------------------
//  Alertas y reportes
// ---------------------------------------------------------------------

/** Lotes con existencia en almacenes activos (o en uno), en el formato de los reportes. */
export async function currentLots(warehouseId?: string): Promise<LotRow[]> {
  const rows = await prisma.stock.findMany({
    where: { quantity: { gt: 0 }, warehouse: { active: true }, warehouseId },
    include: {
      lot: { select: { lotCode: true, expiresAt: true, unitCostCents: true } },
      supply: { select: { name: true, unit: true } },
      warehouse: { select: { name: true } },
    },
  });
  return rows.map((r) => ({
    lotId: r.lotId,
    lotCode: r.lot.lotCode,
    expiresAt: r.lot.expiresAt,
    quantity: r.quantity,
    unitCostCents: r.lot.unitCostCents,
    supplyId: r.supplyId,
    supplyName: r.supply.name,
    unit: r.supply.unit,
    warehouseId: r.warehouseId,
    warehouseName: r.warehouse.name,
  }));
}

export async function alertsData(warehouseId?: string) {
  const [lots, supplies] = await Promise.all([currentLots(warehouseId), supplyList()]);
  const hoy = todayLaPaz();
  return { hoy, expiry: expiryAlerts(lots, hoy), min: minStockAlerts(supplies), stock: stockSummary(lots) };
}

/** Salidas por ficha del período, una fila por lote descontado (para el consumo). */
async function consumptionMovs(desde: string, hasta: string): Promise<ConsumptionMov[]> {
  const movs = await prisma.movement.findMany({
    where: { type: "SALIDA", date: dayRange(desde, hasta) },
    select: {
      quantity: true,
      unitCostCents: true,
      supplyId: true,
      supply: { select: { name: true, unit: true, category: true } },
      dispatch: {
        select: { id: true, practice: { select: { name: true } }, teacher: { select: { name: true } }, subject: { select: { name: true } } },
      },
    },
  });
  return movs.map((m) => ({
    quantity: m.quantity,
    unitCostCents: m.unitCostCents,
    supplyId: m.supplyId,
    supplyName: m.supply.name,
    unit: m.supply.unit,
    category: m.supply.category,
    practice: m.dispatch?.practice?.name ?? null,
    teacher: m.dispatch?.teacher?.name ?? null,
    subject: m.dispatch?.subject?.name ?? null,
    dispatchId: m.dispatch?.id ?? "",
  }));
}

/**
 * Cuadre: compara la tabla de existencias con la suma del kardex por lote y
 * almacén (todos los almacenes, incluso inactivos).
 */
export async function reconciliationData() {
  const [stock, kardex] = await Promise.all([
    prisma.stock.findMany({ select: { lotId: true, warehouseId: true, quantity: true } }),
    prisma.movement.groupBy({ by: ["lotId", "warehouseId"], _sum: { quantity: true } }),
  ]);
  return reconcile(
    stock,
    kardex.map((k) => ({ lotId: k.lotId, warehouseId: k.warehouseId, quantity: k._sum.quantity ?? 0 })),
  );
}

/** Totales del período por tipo de movimiento (cantidad y valor al costo de cada lote). */
async function movementTotals(desde: string, hasta: string) {
  const movs = await prisma.movement.findMany({
    where: { date: dayRange(desde, hasta) },
    select: { type: true, quantity: true, unitCostCents: true },
  });
  const out: Record<string, { quantity: number; valueCents: number; count: number }> = {};
  for (const m of movs) {
    const t = (out[m.type] ??= { quantity: 0, valueCents: 0, count: 0 });
    t.quantity += m.quantity;
    t.valueCents += m.quantity * m.unitCostCents;
    t.count += 1;
  }
  return out;
}

export async function reportData(desde: string, hasta: string) {
  const [lots, movs, diferencias, totales] = await Promise.all([
    currentLots(),
    consumptionMovs(desde, hasta),
    reconciliationData(),
    movementTotals(desde, hasta),
  ]);
  const hoy = todayLaPaz();
  return {
    hoy,
    stock: stockSummary(lots),
    expiry: expiryAlerts(lots, hoy),
    diferencias,
    totales,
    consumo: {
      practice: consumptionBy(movs, "practice"),
      teacher: consumptionBy(movs, "teacher"),
      subject: consumptionBy(movs, "subject"),
      category: consumptionBy(movs, "category"),
      supply: consumptionBy(movs, "supply", "valor"),
    },
  };
}

export type ReportData = Awaited<ReturnType<typeof reportData>>;

// ---------------------------------------------------------------------
//  Traslados y ajustes
// ---------------------------------------------------------------------

export function listTransfers(desde: string, hasta: string) {
  return prisma.transfer.findMany({
    where: { date: dayRange(desde, hasta) },
    orderBy: { number: "desc" },
    include: {
      fromWarehouse: { select: { name: true } },
      toWarehouse: { select: { name: true } },
      _count: { select: { lines: true } },
    },
  });
}

export function transferDetail(id: string) {
  return prisma.transfer.findUnique({
    where: { id },
    include: {
      fromWarehouse: true,
      toWarehouse: true,
      createdBy: { select: { name: true } },
      lines: { orderBy: { id: "asc" }, include: { supply: { select: { id: true, name: true, unit: true } } } },
      movements: {
        where: { type: "TRASLADO_SALIDA" },
        orderBy: { id: "asc" },
        include: { lot: { select: { lotCode: true, expiresAt: true } } },
      },
    },
  });
}

export async function transferFormOptions() {
  const [warehouses, supplies, disponible] = await Promise.all([listWarehouses(true), supplyOptions(), deliverableByWarehouse()]);
  return { warehouses, supplies, disponible };
}

export function listAdjustments(desde: string, hasta: string) {
  return prisma.adjustment.findMany({
    where: { date: dayRange(desde, hasta) },
    orderBy: { number: "desc" },
    include: {
      warehouse: { select: { name: true } },
      createdBy: { select: { name: true } },
      lines: { select: { delta: true } },
    },
  });
}

export function adjustmentDetail(id: string) {
  return prisma.adjustment.findUnique({
    where: { id },
    include: {
      warehouse: true,
      createdBy: { select: { name: true } },
      lines: {
        orderBy: { id: "asc" },
        include: {
          supply: { select: { id: true, name: true, unit: true } },
          lot: { select: { lotCode: true, expiresAt: true, unitCostCents: true } },
        },
      },
    },
  });
}

/**
 * Lotes de un almacén para un ajuste: los que tienen existencia (en una baja
 * por vencimiento, solo los vencidos), por insumo y vencimiento.
 */
export async function lotsForAdjustment(warehouseId: string, soloVencidos: boolean) {
  const hoy = todayLaPaz();
  const rows = await prisma.stock.findMany({
    where: { warehouseId, quantity: { gt: 0 } },
    include: {
      lot: { select: { id: true, lotCode: true, expiresAt: true } },
      supply: { select: { name: true, code: true, unit: true, category: true } },
    },
  });
  return rows
    .filter((r) => !soloVencidos || isExpired(r.lot.expiresAt, hoy))
    .sort(
      (a, b) =>
        a.supply.name.localeCompare(b.supply.name, "es") ||
        (a.lot.expiresAt?.getTime() ?? Number.MAX_SAFE_INTEGER) - (b.lot.expiresAt?.getTime() ?? Number.MAX_SAFE_INTEGER),
    )
    .map((r) => ({
      lotId: r.lotId,
      lotCode: r.lot.lotCode,
      expiresAt: r.lot.expiresAt ? r.lot.expiresAt.toISOString() : null,
      expired: isExpired(r.lot.expiresAt, hoy),
      supplyName: r.supply.name,
      supplyCode: r.supply.code,
      unit: r.supply.unit,
      quantity: r.quantity,
    }));
}
