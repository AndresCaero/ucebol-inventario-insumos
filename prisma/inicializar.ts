/**
 * Datos mínimos para una base nueva (también producción): los tres almacenes
 * de la clínica. No crea datos de ejemplo. Es idempotente.
 *   pnpm db:inicializar
 */
import "dotenv/config";
import { prisma } from "../src/lib/db";

/** Los tres almacenes de la clínica. El General se usa poco: arranca inactivo. */
export const WAREHOUSES = [
  { code: "PB", name: "Insumos Planta Baja", active: true, sortOrder: 1 },
  { code: "P1", name: "Insumos 1er Piso", active: true, sortOrder: 2 },
  { code: "GEN", name: "Almacén General", active: false, sortOrder: 3 },
];

export async function createWarehouses() {
  for (const w of WAREHOUSES) await prisma.warehouse.upsert({ where: { code: w.code }, create: w, update: {} });
}

// Solo cuando se ejecuta directamente (el seed importa WAREHOUSES y createWarehouses).
if (process.argv[1]?.replace(/\\/g, "/").endsWith("prisma/inicializar.ts")) {
  createWarehouses()
    .then(async () => {
      const ws = await prisma.warehouse.findMany({ orderBy: { sortOrder: "asc" } });
      console.log(ws.map((w) => `${w.name} (${w.active ? "activo" : "inactivo"})`).join(" · "));
    })
    .catch((e) => {
      console.error(e);
      process.exit(1);
    })
    .finally(() => prisma.$disconnect());
}
