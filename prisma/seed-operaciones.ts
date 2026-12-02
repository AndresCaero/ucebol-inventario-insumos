/**
 * Operaciones de ejemplo del seed (solo base de desarrollo). Pasan por el mismo
 * servicio que la aplicación: existencias y kardex quedan como en el uso real.
 * Si ya hay entradas registradas, no se crea nada.
 *
 * Las fechas se calculan desde hoy, para que siempre haya lotes por vencer,
 * uno vencido, una ficha de ejemplo y un conteo.
 */
import { prisma } from "../src/lib/db";
import { todayLaPaz } from "../src/lib/fechas";
import { parseAmountToCents } from "../src/lib/money";
import { registerAdjustment, registerDispatch, registerPurchase, registerTransfer } from "../src/lib/inventario/service";

const DAY = 24 * 60 * 60 * 1000;
const noon = (day: string) => new Date(`${day}T12:00:00-04:00`);
/** Día de La Paz desplazado `n` días desde hoy, al mediodía. */
const dia = (n: number) => new Date(noon(todayLaPaz()).getTime() + n * DAY);
const bs = (s: string) => parseAmountToCents(s);

export async function seedOperations(adminId: string, almacenId: string): Promise<void> {
  if ((await prisma.purchase.count()) > 0) {
    console.log("Ya hay entradas registradas: no se crean operaciones de ejemplo.");
    return;
  }
  const w = async (code: string) => (await prisma.warehouse.findUniqueOrThrow({ where: { code } })).id;
  const s = async (code: string) => (await prisma.supply.findUniqueOrThrow({ where: { code } })).id;
  const prov = async (nit: string) => (await prisma.supplier.findUniqueOrThrow({ where: { nit } })).id;
  const [PB, P1] = [await w("PB"), await w("P1")];

  // Entrada 1 (hace 40 días): odontología en Planta Baja. Dos lotes de resina con vencimientos distintos.
  await registerPurchase(
    {
      supplierId: await prov("SEED-PROV-001"),
      warehouseId: PB,
      date: dia(-40),
      invoiceNumber: "F-1021",
      lines: [
        { supplyId: await s("ODO-002"), lotCode: "RA2-2511", expiresAt: dia(25), quantity: 6, unitCostCents: bs("95") },
        { supplyId: await s("ODO-002"), lotCode: "RA2-2604", expiresAt: dia(300), quantity: 10, unitCostCents: bs("98,50") },
        { supplyId: await s("ODO-001"), lotCode: "LID-778", expiresAt: dia(200), quantity: 150, unitCostCents: bs("4,20") },
        { supplyId: await s("ODO-003"), lotCode: "AG-115", expiresAt: dia(70), quantity: 12, unitCostCents: bs("38") },
        { supplyId: await s("ODO-006"), lotCode: "", expiresAt: null, quantity: 40, unitCostCents: bs("22") },
        { supplyId: await s("ODO-008"), lotCode: "EY-09", expiresAt: dia(500), quantity: 8, unitCostCents: bs("35") },
      ],
    },
    adminId,
  );

  // Entrada 2 (hace 35 días): insumos médicos en Planta Baja, con un lote de gasa ya vencido para ver la alerta.
  await registerPurchase(
    {
      supplierId: await prov("SEED-PROV-002"),
      warehouseId: PB,
      date: dia(-35),
      lines: [
        { supplyId: await s("MED-001"), lotCode: "GN-M-0925", expiresAt: dia(400), quantity: 30, unitCostCents: bs("85") },
        { supplyId: await s("MED-002"), lotCode: "BQ-334", expiresAt: dia(50), quantity: 6, unitCostCents: bs("45") },
        { supplyId: await s("MED-005"), lotCode: "GZ-100", expiresAt: dia(-3), quantity: 20, unitCostCents: bs("6,50") },
        { supplyId: await s("MED-005"), lotCode: "GZ-200", expiresAt: dia(240), quantity: 60, unitCostCents: bs("6,80") },
        { supplyId: await s("MED-003"), lotCode: "JR5-44", expiresAt: dia(700), quantity: 300, unitCostCents: bs("1,10") },
      ],
    },
    almacenId,
  );

  // Entrada 3 (hace 20 días): 1er Piso.
  await registerPurchase(
    {
      supplierId: await prov("SEED-PROV-002"),
      warehouseId: P1,
      date: dia(-20),
      lines: [
        { supplyId: await s("MED-004"), lotCode: "AGL-7", expiresAt: dia(85), quantity: 4, unitCostCents: bs("32") },
        { supplyId: await s("MED-006"), lotCode: "ALG-3", expiresAt: dia(900), quantity: 6, unitCostCents: bs("28") },
        { supplyId: await s("ODO-007"), lotCode: "", expiresAt: null, quantity: 25, unitCostCents: bs("15") },
      ],
    },
    almacenId,
  );

  // Traslado (hace 15 días): guantes de Planta Baja al 1er Piso.
  await registerTransfer(
    { fromWarehouseId: PB, toWarehouseId: P1, date: dia(-15), lines: [{ supplyId: await s("MED-001"), quantity: 8 }] },
    almacenId,
  );

  // Salidas por ficha (FEFO): la primera cruza los dos lotes de resina.
  const practica = async (name: string) => (await prisma.practice.findUniqueOrThrow({ where: { name } })).id;
  const docente = async (name: string) => (await prisma.teacher.findUniqueOrThrow({ where: { name } })).id;
  const materia = async (name: string) => (await prisma.subject.findUniqueOrThrow({ where: { name } })).id;
  await registerDispatch(
    {
      warehouseId: PB,
      ticketNumber: "4501",
      ticketDate: dia(-10),
      date: dia(-10),
      recipientType: "ESTUDIANTE",
      recipientName: "Valeria Gutiérrez (prueba)",
      practiceId: await practica("Restauración con resina"),
      teacherId: await docente("Dra. Lucía Rojas"),
      subjectId: await materia("Operatoria Dental II"),
      lines: [
        { supplyId: await s("ODO-002"), quantity: 8 },
        { supplyId: await s("ODO-003"), quantity: 1 },
        { supplyId: await s("ODO-001"), quantity: 2 },
      ],
    },
    almacenId,
  );
  await registerDispatch(
    {
      warehouseId: PB,
      ticketNumber: "4502",
      ticketDate: dia(-5),
      date: dia(-5),
      recipientType: "ESTUDIANTE",
      recipientName: "Marcelo Choque (prueba)",
      practiceId: await practica("Exodoncia simple"),
      teacherId: await docente("Dr. Jorge Suárez"),
      subjectId: await materia("Cirugía Bucal I"),
      lines: [
        { supplyId: await s("ODO-001"), quantity: 3 },
        { supplyId: await s("MED-005"), quantity: 4 },
        { supplyId: await s("MED-001"), quantity: 1 },
      ],
    },
    almacenId,
  );
  await registerDispatch(
    {
      warehouseId: P1,
      ticketNumber: "4510",
      ticketDate: dia(-2),
      date: dia(-2),
      recipientType: "PACIENTE",
      recipientName: "Rosa Mamani (prueba)",
      practiceId: await practica("Curación de heridas (enfermería)"),
      lines: [
        { supplyId: await s("MED-006"), quantity: 1 },
        { supplyId: await s("MED-001"), quantity: 1 },
      ],
    },
    almacenId,
  );

  // Conteo físico (ayer) en 1er Piso: falta una fresa.
  const fresas = await prisma.stock.findFirstOrThrow({ where: { warehouseId: P1, supply: { code: "ODO-007" } } });
  const guantesP1 = await prisma.stock.findFirstOrThrow({ where: { warehouseId: P1, supply: { code: "MED-001" } } });
  await registerAdjustment(
    {
      warehouseId: P1,
      reason: "CONTEO",
      date: dia(-1),
      notes: "Conteo de fin de mes (ejemplo)",
      lines: [
        { lotId: fresas.lotId, expectedSystem: fresas.quantity, countedQuantity: fresas.quantity - 1 },
        { lotId: guantesP1.lotId, expectedSystem: guantesP1.quantity, countedQuantity: guantesP1.quantity },
      ],
    },
    adminId,
  );
}
