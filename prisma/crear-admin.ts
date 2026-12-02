/**
 * Crea (o confirma) la primera cuenta de Administración, sin datos de ejemplo.
 * Pensado para la base de producción, donde no se corre el seed.
 *
 *   ADMIN_EMAIL=... ADMIN_NAME="..." pnpm db:crear-admin
 *
 * Si no se pasa ADMIN_PASSWORD, la contraseña se pide en la terminal sin
 * mostrarla (así solo la conoce quien la escribe). Para producción, apunte a
 * su archivo de variables: DOTENV_CONFIG_PATH=.env.production.local
 *
 * Si el correo ya existe, no cambia nada. La contraseña se cambia luego en /cuenta.
 */
import "dotenv/config";
import { hashPassword } from "better-auth/crypto";
import { prisma } from "../src/lib/db";

/** Pide un texto en la terminal sin mostrarlo (muestra * por cada carácter). */
function askHidden(question: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const stdin = process.stdin;
    if (!stdin.isTTY) return reject(new Error("Pase ADMIN_PASSWORD o ejecute el comando en una terminal."));
    process.stdout.write(question);
    let value = "";
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");
    const onData = (chunk: string) => {
      for (const ch of chunk) {
        if (ch === "\r" || ch === "\n") {
          stdin.setRawMode(false);
          stdin.pause();
          stdin.off("data", onData);
          process.stdout.write("\n");
          return resolve(value);
        }
        if (ch === "\u0003") {
          stdin.setRawMode(false);
          process.stdout.write("\n");
          return reject(new Error("Cancelado."));
        }
        if (ch === "\u007f" || ch === "\b") {
          if (value.length > 0) {
            value = value.slice(0, -1);
            process.stdout.write("\b \b");
          }
          continue;
        }
        value += ch;
        process.stdout.write("*");
      }
    };
    stdin.on("data", onData);
  });
}

async function main() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const name = process.env.ADMIN_NAME?.trim() || "Administración";
  if (!email || !email.includes("@")) throw new Error("Falta ADMIN_EMAIL.");

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    console.log(`Ya existe el usuario ${email} (rol ${existing.role}); no se cambió nada.`);
    return;
  }

  let password = process.env.ADMIN_PASSWORD ?? "";
  if (!password) {
    password = await askHidden(`Contraseña para ${email} (mínimo 8 caracteres): `);
    const again = await askHidden("Repita la contraseña: ");
    if (password !== again) throw new Error("Las dos contraseñas no coinciden. No se creó la cuenta.");
  }
  if (password.length < 8) throw new Error("La contraseña debe tener al menos 8 caracteres.");

  const id = crypto.randomUUID();
  await prisma.user.create({
    data: {
      id,
      email,
      name,
      role: "ADMINISTRACION",
      emailVerified: true,
      accounts: { create: { id: crypto.randomUUID(), accountId: id, providerId: "credential", password: await hashPassword(password) } },
    },
  });
  console.log(`Cuenta de Administración creada: ${email}`);
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
