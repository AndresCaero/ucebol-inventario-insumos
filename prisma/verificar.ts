/**
 * Verificación de la base (solo lectura): sirve para dev y para producción.
 *   pnpm db:verificar
 *
 * - Que existan los triggers que hacen inmutable el kardex.
 * - Que las existencias de cada lote y almacén cuadren con la suma del kardex.
 * Sale con código 1 si algo no está bien.
 */
import "dotenv/config";
import { prisma } from "../src/lib/db";
import { reconcile } from "../src/lib/inventario/kardex";

async function main() {
  const triggers = await prisma.$queryRaw<{ tgname: string }[]>`
    SELECT tgname::text AS tgname FROM pg_trigger WHERE tgrelid = '"Movement"'::regclass AND NOT tgisinternal ORDER BY tgname`;
  const nombres = triggers.map((t) => t.tgname);
  const triggersOk = ["Movement_inmutable", "Movement_sin_truncate"].every((t) => nombres.includes(t));
  console.log(`Kardex inmutable (triggers ${nombres.join(", ") || "ninguno"}): ${triggersOk ? "sí" : "NO"}`);

  const [stock, kardex, movimientos] = await Promise.all([
    prisma.stock.findMany({ select: { lotId: true, warehouseId: true, quantity: true } }),
    prisma.movement.groupBy({ by: ["lotId", "warehouseId"], _sum: { quantity: true } }),
    prisma.movement.count(),
  ]);
  const diferencias = reconcile(
    stock,
    kardex.map((k) => ({ lotId: k.lotId, warehouseId: k.warehouseId, quantity: k._sum.quantity ?? 0 })),
  );
  console.log(`Existencias vs kardex: ${stock.length} existencias, ${movimientos} movimientos, ${diferencias.length} diferencias.`);
  for (const d of diferencias) console.log(`  lote ${d.lotId} en ${d.warehouseId}: stock ${d.stock}, kardex ${d.kardex}`);

  if (!triggersOk || diferencias.length > 0) process.exitCode = 1;
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
