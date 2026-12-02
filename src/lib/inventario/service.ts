/**
 * Servicio de inventario: cada operación es UNA transacción que actualiza las
 * existencias (`Stock`) y escribe el kardex (`Movement`) a la vez (ADR-0002).
 *
 * Sin `server-only` a propósito: el seed también lo usa.
 */
import { Prisma } from "@/generated/prisma/client";
import type { AdjustmentReason, RecipientType } from "@/generated/prisma/enums";
import { prisma, type Tx } from "@/lib/db";
import { formatDateBo, toLaPazDateString } from "@/lib/fechas";
import { allocateLines, InventoryError, mergeLines, type LineRequest, type LotStock } from "./fefo";
import { buildPurchase, normalizeTicket } from "./rules";
import { assertTransfer, buildAdjustment } from "./ajustes";
import { assertTicketDates, costLines, ticketWarning, type TicketUse } from "./salidas";

export const TX_OPTIONS = { timeout: 20_000, maxWait: 10_000 };

// ---------------------------------------------------------------------
//  Entradas por compra
// ---------------------------------------------------------------------

export type RegisterPurchaseInput = {
  supplierId: string;
  warehouseId: string;
  date: Date;
  invoiceNumber?: string | null;
  notes?: string | null;
  lines: {
    supplyId: string;
    lotCode: string;
    expiresAt: Date | null;
    quantity: number;
    unitCostCents: number;
  }[];
};

export async function registerPurchase(input: RegisterPurchaseInput, userId: string) {
  return prisma.$transaction(async (tx) => {
    const [supplier, warehouse, supplies] = await Promise.all([
      tx.supplier.findUnique({ where: { id: input.supplierId } }),
      tx.warehouse.findUnique({ where: { id: input.warehouseId } }),
      tx.supply.findMany({
        where: { id: { in: [...new Set(input.lines.map((l) => l.supplyId))] } },
        select: { id: true, name: true, active: true, tracksExpiry: true },
      }),
    ]);
    if (!supplier || !supplier.active) throw new InventoryError("El proveedor no existe o está inactivo.");
    if (!warehouse || !warehouse.active) throw new InventoryError("El almacén no existe o está inactivo.");

    const built = buildPurchase(input.lines, new Map(supplies.map((s) => [s.id, s])), toLaPazDateString(input.date));

    // Un lote por línea: así cada lote conserva su costo (valorización por lote).
    const lots: { id: string }[] = [];
    for (const l of built.lines) {
      lots.push(
        await tx.lot.create({
          data: {
            supplyId: l.supplyId,
            lotCode: l.lotCode,
            expiresAt: l.expiresAt,
            unitCostCents: l.unitCostCents,
            receivedAt: input.date,
          },
          select: { id: true },
        }),
      );
    }

    const purchase = await tx.purchase.create({
      data: {
        date: input.date,
        supplierId: supplier.id,
        warehouseId: warehouse.id,
        invoiceNumber: input.invoiceNumber?.trim() || null,
        notes: input.notes?.trim() || null,
        totalCents: built.totalCents,
        createdById: userId,
        lines: {
          create: built.lines.map((l, i) => ({
            supplyId: l.supplyId,
            lotId: lots[i].id,
            quantity: l.quantity,
            unitCostCents: l.unitCostCents,
            subtotalCents: l.subtotalCents,
          })),
        },
      },
      select: { id: true, number: true },
    });

    await tx.stock.createMany({
      data: built.lines.map((l, i) => ({ lotId: lots[i].id, warehouseId: warehouse.id, supplyId: l.supplyId, quantity: l.quantity })),
    });
    await tx.movement.createMany({
      data: built.lines.map((l, i) => ({
        type: "ENTRADA" as const,
        date: input.date,
        supplyId: l.supplyId,
        lotId: lots[i].id,
        warehouseId: warehouse.id,
        quantity: l.quantity,
        unitCostCents: l.unitCostCents,
        userId,
        purchaseId: purchase.id,
      })),
    });

    return purchase;
  }, TX_OPTIONS);
}

// ---------------------------------------------------------------------
//  Utilidades de existencias
// ---------------------------------------------------------------------

/**
 * Bloquea (FOR UPDATE) las existencias de esos insumos en el almacén y las
 * devuelve con su lote. Dos salidas simultáneas del mismo insumo esperan una a
 * la otra: ninguna puede dejar el stock negativo ni entregar el mismo lote dos veces.
 */
export async function lockStocks(tx: Tx, warehouseId: string, supplyIds: string[]) {
  if (supplyIds.length === 0) return [];
  await tx.$queryRaw`SELECT id FROM "Stock" WHERE "warehouseId" = ${warehouseId} AND "supplyId" IN (${Prisma.join(supplyIds)}) FOR UPDATE`;
  return tx.stock.findMany({
    where: { warehouseId, supplyId: { in: supplyIds }, quantity: { gt: 0 } },
    include: { lot: { select: { id: true, expiresAt: true, receivedAt: true, unitCostCents: true } } },
  });
}

/** Agrupa existencias por insumo en el formato que usa FEFO. */
export function lotsBySupply(stocks: { supplyId: string; quantity: number; lot: { id: string; expiresAt: Date | null; receivedAt: Date } }[]) {
  const map = new Map<string, LotStock[]>();
  for (const s of stocks) {
    const list = map.get(s.supplyId) ?? [];
    list.push({ lotId: s.lot.id, quantity: s.quantity, expiresAt: s.lot.expiresAt, receivedAt: s.lot.receivedAt });
    map.set(s.supplyId, list);
  }
  return map;
}

/** Descuenta una cantidad de un lote en un almacén, solo si alcanza (guardia además del bloqueo). */
export async function decrementStock(tx: Tx, lotId: string, warehouseId: string, quantity: number) {
  const { count } = await tx.stock.updateMany({
    where: { lotId, warehouseId, quantity: { gte: quantity } },
    data: { quantity: { decrement: quantity } },
  });
  if (count === 0) throw new InventoryError("Las existencias cambiaron mientras registraba. Vuelva a intentarlo.");
}

async function supplyNames(tx: Tx, ids: string[]) {
  const rows = await tx.supply.findMany({ where: { id: { in: ids } }, select: { id: true, name: true, active: true } });
  return new Map(rows.map((r) => [r.id, r]));
}

// ---------------------------------------------------------------------
//  Salidas por ficha de caja (FEFO)
// ---------------------------------------------------------------------

export type RegisterDispatchInput = {
  warehouseId: string;
  ticketNumber: string;
  ticketDate: Date;
  date: Date;
  recipientType: RecipientType;
  recipientName: string;
  practiceId?: string | null;
  teacherId?: string | null;
  subjectId?: string | null;
  notes?: string | null;
  lines: LineRequest[];
};

/** Error de ficha repetida, con la salida que ya la usó. */
export class DuplicateTicketError extends InventoryError {
  constructor(
    public readonly existing: { id: string; number: number; date: Date },
    ticket: string,
  ) {
    super(`La ficha ${ticket} ya se entregó en este almacén (salida S-${existing.number} del ${formatDateBo(existing.date)}).`);
  }
}

/** Dónde se usó una ficha (cualquier almacén). */
export async function findTicketUses(ticketNumber: string, db: Tx | typeof prisma = prisma): Promise<TicketUse[]> {
  const rows = await db.dispatch.findMany({
    where: { ticketNumber },
    select: { id: true, number: true, date: true, warehouseId: true, warehouse: { select: { name: true } } },
    orderBy: { number: "asc" },
  });
  return rows.map((r) => ({ id: r.id, number: r.number, date: r.date, warehouseId: r.warehouseId, warehouseName: r.warehouse.name }));
}

export async function registerDispatch(input: RegisterDispatchInput, userId: string) {
  const ticket = normalizeTicket(input.ticketNumber);
  const deliveryDay = toLaPazDateString(input.date);
  assertTicketDates(toLaPazDateString(input.ticketDate), deliveryDay);
  const recipientName = input.recipientName.trim();
  if (!recipientName) throw new InventoryError("Escriba el nombre del estudiante o paciente que figura en la ficha.");
  const lines = mergeLines(input.lines);
  if (lines.length === 0) throw new InventoryError("Agregue al menos un insumo a la salida.");

  try {
    return await prisma.$transaction(async (tx) => {
      const warehouse = await tx.warehouse.findUnique({ where: { id: input.warehouseId } });
      if (!warehouse || !warehouse.active) throw new InventoryError("El almacén no existe o está inactivo.");

      const { duplicate } = ticketWarning(await findTicketUses(ticket, tx), warehouse.id);
      if (duplicate) throw new DuplicateTicketError(duplicate, ticket);

      const supplyIds = lines.map((l) => l.supplyId);
      const names = await supplyNames(tx, supplyIds);
      for (const id of supplyIds) {
        const s = names.get(id);
        if (!s) throw new InventoryError("Uno de los insumos no existe.");
        if (!s.active) throw new InventoryError(`El insumo «${s.name}» está dado de baja.`);
      }

      const stocks = await lockStocks(tx, warehouse.id, supplyIds);
      const allocated = allocateLines(lines, lotsBySupply(stocks), deliveryDay, (id) => `«${names.get(id)?.name ?? "insumo"}»`);
      const costed = costLines(allocated, new Map(stocks.map((s) => [s.lot.id, s.lot.unitCostCents])));

      const dispatch = await tx.dispatch.create({
        data: {
          date: input.date,
          warehouseId: warehouse.id,
          ticketNumber: ticket,
          ticketDate: input.ticketDate,
          recipientType: input.recipientType,
          recipientName,
          practiceId: input.practiceId || null,
          teacherId: input.teacherId || null,
          subjectId: input.subjectId || null,
          notes: input.notes?.trim() || null,
          totalCostCents: costed.totalCents,
          createdById: userId,
          lines: { create: costed.lines.map((l) => ({ supplyId: l.supplyId, quantity: l.quantity, costCents: l.costCents })) },
        },
        select: { id: true, number: true },
      });

      for (const l of costed.lines) {
        for (const a of l.allocations) await decrementStock(tx, a.lotId, warehouse.id, a.quantity);
      }
      await tx.movement.createMany({
        data: costed.lines.flatMap((l) =>
          l.allocations.map((a) => ({
            type: "SALIDA" as const,
            date: input.date,
            supplyId: l.supplyId,
            lotId: a.lotId,
            warehouseId: warehouse.id,
            quantity: -a.quantity,
            unitCostCents: a.unitCostCents,
            userId,
            dispatchId: dispatch.id,
          })),
        ),
      });
      return dispatch;
    }, TX_OPTIONS);
  } catch (e) {
    // Dos registros simultáneos de la misma ficha: el índice único frena al segundo.
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      const { duplicate } = ticketWarning(await findTicketUses(ticket), input.warehouseId);
      if (duplicate) throw new DuplicateTicketError(duplicate, ticket);
    }
    throw e;
  }
}

// ---------------------------------------------------------------------
//  Traslados entre almacenes
// ---------------------------------------------------------------------

export type RegisterTransferInput = {
  fromWarehouseId: string;
  toWarehouseId: string;
  date: Date;
  notes?: string | null;
  lines: LineRequest[];
};

/**
 * Traslado: salen del origen los lotes que vencen primero (sin vencidos) y
 * entran al destino con el mismo lote, vencimiento y costo.
 */
export async function registerTransfer(input: RegisterTransferInput, userId: string) {
  assertTransfer(input.fromWarehouseId, input.toWarehouseId);
  const lines = mergeLines(input.lines);
  if (lines.length === 0) throw new InventoryError("Agregue al menos un insumo al traslado.");
  const day = toLaPazDateString(input.date);

  return prisma.$transaction(async (tx) => {
    const [from, to] = await Promise.all([
      tx.warehouse.findUnique({ where: { id: input.fromWarehouseId } }),
      tx.warehouse.findUnique({ where: { id: input.toWarehouseId } }),
    ]);
    if (!from || !from.active) throw new InventoryError("El almacén de origen no existe o está inactivo.");
    if (!to || !to.active) throw new InventoryError("El almacén de destino no existe o está inactivo.");

    const supplyIds = lines.map((l) => l.supplyId);
    const names = await supplyNames(tx, supplyIds);
    const stocks = await lockStocks(tx, from.id, supplyIds);
    const allocated = allocateLines(lines, lotsBySupply(stocks), day, (id) => `«${names.get(id)?.name ?? "insumo"}» en ${from.name}`);
    const costOf = new Map(stocks.map((s) => [s.lot.id, s.lot.unitCostCents]));

    const transfer = await tx.transfer.create({
      data: {
        date: input.date,
        fromWarehouseId: from.id,
        toWarehouseId: to.id,
        notes: input.notes?.trim() || null,
        createdById: userId,
        lines: { create: allocated.map((l) => ({ supplyId: l.supplyId, quantity: l.quantity })) },
      },
      select: { id: true, number: true },
    });

    const movements = [];
    for (const l of allocated) {
      for (const a of l.allocations) {
        await decrementStock(tx, a.lotId, from.id, a.quantity);
        await tx.stock.upsert({
          where: { lotId_warehouseId: { lotId: a.lotId, warehouseId: to.id } },
          create: { lotId: a.lotId, warehouseId: to.id, supplyId: l.supplyId, quantity: a.quantity },
          update: { quantity: { increment: a.quantity } },
        });
        const common = { date: input.date, supplyId: l.supplyId, lotId: a.lotId, unitCostCents: costOf.get(a.lotId) ?? 0, userId, transferId: transfer.id };
        movements.push({ ...common, type: "TRASLADO_SALIDA" as const, warehouseId: from.id, quantity: -a.quantity });
        movements.push({ ...common, type: "TRASLADO_ENTRADA" as const, warehouseId: to.id, quantity: a.quantity });
      }
    }
    await tx.movement.createMany({ data: movements });
    return transfer;
  }, TX_OPTIONS);
}

// ---------------------------------------------------------------------
//  Ajustes (conteo físico, vencidos, merma)
// ---------------------------------------------------------------------

export type RegisterAdjustmentInput = {
  warehouseId: string;
  reason: AdjustmentReason;
  date: Date;
  notes?: string | null;
  /** `expectedSystem`: lo que decía el sistema cuando se abrió el formulario. */
  lines: { lotId: string; countedQuantity: number; expectedSystem: number }[];
};

export async function registerAdjustment(input: RegisterAdjustmentInput, userId: string) {
  if (input.lines.length === 0) throw new InventoryError("Elija al menos un lote para el ajuste.");
  if (input.reason !== "CONTEO" && !input.notes?.trim()) {
    throw new InventoryError("Explique el motivo en las notas (qué pasó con estos insumos).");
  }
  const lotIds = [...new Set(input.lines.map((l) => l.lotId))];

  return prisma.$transaction(async (tx) => {
    const warehouse = await tx.warehouse.findUnique({ where: { id: input.warehouseId } });
    if (!warehouse) throw new InventoryError("El almacén no existe.");

    await tx.$queryRaw`SELECT id FROM "Stock" WHERE "warehouseId" = ${warehouse.id} AND "lotId" IN (${Prisma.join(lotIds)}) FOR UPDATE`;
    const stocks = await tx.stock.findMany({
      where: { warehouseId: warehouse.id, lotId: { in: lotIds } },
      include: { lot: { select: { unitCostCents: true, lotCode: true } }, supply: { select: { name: true } } },
    });
    const byLot = new Map(stocks.map((s) => [s.lotId, s]));

    const built = buildAdjustment(
      input.lines.map((l) => {
        const s = byLot.get(l.lotId);
        if (!s) throw new InventoryError("Uno de los lotes no está en este almacén.");
        if (s.quantity !== l.expectedSystem) {
          throw new InventoryError(
            `Las existencias de «${s.supply.name}» (lote ${s.lot.lotCode}) cambiaron mientras contaba: el sistema ahora dice ${s.quantity}. Vuelva a cargar el conteo.`,
          );
        }
        return { lotId: l.lotId, supplyId: s.supplyId, systemQuantity: s.quantity, countedQuantity: l.countedQuantity };
      }),
      input.reason,
    );

    const adjustment = await tx.adjustment.create({
      data: {
        date: input.date,
        warehouseId: warehouse.id,
        reason: input.reason,
        notes: input.notes?.trim() || null,
        createdById: userId,
        lines: { create: built },
      },
      select: { id: true, number: true },
    });

    const changed = built.filter((l) => l.delta !== 0);
    for (const l of changed) {
      const { count } = await tx.stock.updateMany({
        where: { lotId: l.lotId, warehouseId: warehouse.id, quantity: l.systemQuantity },
        data: { quantity: l.countedQuantity },
      });
      if (count === 0) throw new InventoryError("Las existencias cambiaron mientras registraba. Vuelva a intentarlo.");
    }
    if (changed.length > 0) {
      await tx.movement.createMany({
        data: changed.map((l) => ({
          type: "AJUSTE" as const,
          date: input.date,
          supplyId: l.supplyId,
          lotId: l.lotId,
          warehouseId: warehouse.id,
          quantity: l.delta,
          unitCostCents: byLot.get(l.lotId)!.lot.unitCostCents,
          userId,
          adjustmentId: adjustment.id,
        })),
      });
    }
    return { ...adjustment, changed: changed.length };
  }, TX_OPTIONS);
}
