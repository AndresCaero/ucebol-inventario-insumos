/**
 * Datos de ejemplo para desarrollo (rama Neon "dev"). Nunca contra producción.
 * Es idempotente: se puede ejecutar varias veces sin duplicar datos.
 *   pnpm db:seed
 *
 * Usuarios de prueba (contraseña: la de SEED_PASSWORD en .env):
 *   admin@ucebol.test      → Administración
 *   almacen@ucebol.test    → Responsable de almacén
 *   auditoria@ucebol.test  → Auditoría (solo lectura)
 *
 * Las entradas y salidas de ejemplo pasan por el mismo servicio que usa la
 * aplicación, así que existencias y kardex quedan igual que en el uso real.
 */
import "dotenv/config";
import { hashPassword } from "better-auth/crypto";
import { prisma } from "../src/lib/db";
import type { Role, SupplyCategory } from "../src/generated/prisma/enums";
import { seedOperations } from "./seed-operaciones";

function seedPassword(): string {
  const password = process.env.SEED_PASSWORD;
  if (!password || password.length < 8) {
    throw new Error("Define SEED_PASSWORD en .env (mínimo 8 caracteres) para crear los usuarios de prueba.");
  }
  return password;
}

async function seedUser(email: string, name: string, role: Role, passwordHash: string) {
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) return existing;
  // Usuario y cuenta juntos: si falla la cuenta, no queda un usuario sin contraseña.
  const id = crypto.randomUUID();
  return prisma.user.create({
    data: {
      id,
      email,
      name,
      role,
      emailVerified: true,
      accounts: { create: { id: crypto.randomUUID(), accountId: id, providerId: "credential", password: passwordHash } },
    },
  });
}

/** Los tres almacenes de la clínica. El General se usa poco: arranca inactivo. */
export const WAREHOUSES = [
  { code: "PB", name: "Insumos Planta Baja", active: true, sortOrder: 1 },
  { code: "P1", name: "Insumos 1er Piso", active: true, sortOrder: 2 },
  { code: "GEN", name: "Almacén General", active: false, sortOrder: 3 },
];

type SupplySeed = {
  code: string;
  name: string;
  presentation?: string;
  unit: string;
  category: SupplyCategory;
  minStock: number;
  tracksExpiry?: boolean;
};

const SUPPLIES: SupplySeed[] = [
  { code: "MED-001", name: "Guantes de nitrilo talla M", presentation: "Caja x 100", unit: "caja", category: "MEDICO", minStock: 10 },
  { code: "MED-002", name: "Barbijo quirúrgico descartable", presentation: "Caja x 50", unit: "caja", category: "MEDICO", minStock: 8 },
  { code: "MED-003", name: "Jeringa descartable 5 ml", unit: "unidad", category: "MEDICO", minStock: 100 },
  { code: "MED-004", name: "Alcohol en gel", presentation: "Frasco 1 L", unit: "frasco", category: "MEDICO", minStock: 5 },
  { code: "MED-005", name: "Gasa estéril 10 x 10 cm", presentation: "Sobre x 10", unit: "sobre", category: "MEDICO", minStock: 50 },
  { code: "MED-006", name: "Algodón hidrófilo", presentation: "Rollo 500 g", unit: "rollo", category: "MEDICO", minStock: 4 },
  { code: "ODO-001", name: "Lidocaína 2 % con epinefrina", presentation: "Carpule 1,8 ml", unit: "carpule", category: "ODONTOLOGICO", minStock: 100 },
  { code: "ODO-002", name: "Resina compuesta A2", presentation: "Jeringa 4 g", unit: "jeringa", category: "ODONTOLOGICO", minStock: 10 },
  { code: "ODO-003", name: "Ácido grabador 37 %", presentation: "Jeringa 5 ml", unit: "jeringa", category: "ODONTOLOGICO", minStock: 10 },
  { code: "ODO-004", name: "Adhesivo dental monocomponente", presentation: "Frasco 5 ml", unit: "frasco", category: "ODONTOLOGICO", minStock: 5 },
  { code: "ODO-005", name: "Hidróxido de calcio", presentation: "Kit pasta base + catalizador", unit: "kit", category: "ODONTOLOGICO", minStock: 3 },
  { code: "ODO-006", name: "Espejo bucal N.º 5", unit: "unidad", category: "ODONTOLOGICO", minStock: 20, tracksExpiry: false },
  { code: "ODO-007", name: "Fresa de diamante redonda", unit: "unidad", category: "ODONTOLOGICO", minStock: 30, tracksExpiry: false },
  { code: "ODO-008", name: "Eyector de saliva descartable", presentation: "Bolsa x 100", unit: "bolsa", category: "ODONTOLOGICO", minStock: 5 },
];

const SUPPLIERS = [
  { nit: "SEED-PROV-001", name: "Distribuidora Dental Oriente", phone: "+591 70000001" },
  { nit: "SEED-PROV-002", name: "Insumos Médicos Santa Cruz", phone: "+591 70000002" },
];

const PRACTICES = [
  "Restauración con resina",
  "Exodoncia simple",
  "Profilaxis y fluorización",
  "Endodoncia unirradicular",
  "Sellantes de fosas y fisuras",
  "Curación de heridas (enfermería)",
];
const TEACHERS = ["Dra. María Fernández", "Dr. Jorge Suárez", "Dra. Lucía Rojas"];
const SUBJECTS = ["Clínica Integral I", "Operatoria Dental II", "Cirugía Bucal I", "Endodoncia I", "Odontopediatría"];

async function seedCatalogs() {
  for (const w of WAREHOUSES) await prisma.warehouse.upsert({ where: { code: w.code }, create: w, update: {} });
  for (const s of SUPPLIES) await prisma.supply.upsert({ where: { code: s.code }, create: s, update: {} });
  for (const s of SUPPLIERS) await prisma.supplier.upsert({ where: { nit: s.nit }, create: s, update: {} });
  for (const name of PRACTICES) await prisma.practice.upsert({ where: { name }, create: { name }, update: {} });
  for (const name of TEACHERS) await prisma.teacher.upsert({ where: { name }, create: { name }, update: {} });
  for (const name of SUBJECTS) await prisma.subject.upsert({ where: { name }, create: { name }, update: {} });
}

async function main() {
  const passwordHash = await hashPassword(seedPassword());
  const admin = await seedUser("admin@ucebol.test", "Administración (prueba)", "ADMINISTRACION", passwordHash);
  const almacen = await seedUser("almacen@ucebol.test", "Responsable de almacén (prueba)", "RESPONSABLE", passwordHash);
  await seedUser("auditoria@ucebol.test", "Auditoría (prueba)", "AUDITORIA", passwordHash);

  await seedCatalogs();
  await seedOperations(admin.id, almacen.id);

  const [insumos, lotes, movimientos] = await Promise.all([prisma.supply.count(), prisma.lot.count(), prisma.movement.count()]);
  console.log(`Insumos: ${insumos} · Lotes: ${lotes} · Movimientos del kardex: ${movimientos}`);
  console.log("✅ Listo.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
