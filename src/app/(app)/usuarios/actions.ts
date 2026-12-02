"use server";

import { revalidatePath } from "next/cache";
import { hashPassword } from "better-auth/crypto";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/dal";
import { InventoryError } from "@/lib/inventario/fefo";
import { guard, type Result } from "@/lib/result";
import { ROLES, obligatorio } from "@/lib/validation";

const usuarioSchema = z.object({
  name: obligatorio("El nombre", 120),
  email: z.email("Escriba un correo válido.").transform((e) => e.trim().toLowerCase()),
  role: z.enum(ROLES, { error: "Elija el rol." }),
  password: z.string().min(8, "La contraseña debe tener al menos 8 caracteres.").max(128),
});

/**
 * Administración crea las cuentas (no hay registro público). La contraseña se
 * guarda con el mismo hash que usa Better Auth para iniciar sesión.
 */
export async function crearUsuario(_prev: Result<unknown> | null, data: FormData): Promise<Result<{ id: string }>> {
  await requireAdmin();
  return guard(async () => {
    const d = usuarioSchema.parse(Object.fromEntries(data));
    const id = crypto.randomUUID();
    const user = await prisma.user.create({
      data: {
        id,
        name: d.name,
        email: d.email,
        role: d.role,
        emailVerified: true,
        accounts: {
          create: { id: crypto.randomUUID(), accountId: id, providerId: "credential", password: await hashPassword(d.password) },
        },
      },
      select: { id: true },
    });
    revalidatePath("/usuarios");
    return user;
  });
}

const restablecerSchema = z.object({
  userId: z.string().min(1, "Elija la cuenta."),
  password: z.string().min(8, "La contraseña nueva debe tener al menos 8 caracteres.").max(128),
});

/**
 * Asigna una contraseña nueva a una cuenta (olvido de contraseña). Se cierran
 * sus sesiones abiertas; la persona la cambia luego en «Mi cuenta».
 */
export async function restablecerContrasena(_prev: Result<unknown> | null, data: FormData): Promise<Result<null>> {
  await requireAdmin();
  return guard(async () => {
    const d = restablecerSchema.parse(Object.fromEntries(data));
    const { count } = await prisma.account.updateMany({
      where: { userId: d.userId, providerId: "credential" },
      data: { password: await hashPassword(d.password) },
    });
    if (count === 0) throw new InventoryError("Esa cuenta no tiene contraseña registrada.");
    await prisma.session.deleteMany({ where: { userId: d.userId } });
    return null;
  });
}

/**
 * Quita o devuelve el acceso a una cuenta (no se borra: su nombre queda en el
 * kardex). Al quitarlo se cierran sus sesiones abiertas.
 */
export async function cambiarAcceso(userId: string, active: boolean): Promise<Result<null>> {
  const me = await requireAdmin();
  return guard(async () => {
    const id = z.string().min(1).parse(userId);
    if (id === me.id) throw new InventoryError("No puede quitarse el acceso a usted mismo.");
    await prisma.user.update({ where: { id }, data: { active: z.boolean().parse(active) } });
    if (!active) await prisma.session.deleteMany({ where: { userId: id } });
    revalidatePath("/usuarios");
    return null;
  });
}

/** Cambia el rol de una cuenta. Nadie puede quitarse a sí mismo el rol de Administración. */
export async function cambiarRol(userId: string, role: string): Promise<Result<null>> {
  const me = await requireAdmin();
  return guard(async () => {
    const id = z.string().min(1).parse(userId);
    const r = z.enum(ROLES).parse(role);
    if (id === me.id && r !== "ADMINISTRACION") {
      throw new InventoryError("No puede quitarse a usted mismo el rol de Administración.");
    }
    await prisma.user.update({ where: { id }, data: { role: r } });
    // Las sesiones abiertas guardan el rol: se cierran para que vuelva a ingresar con el nuevo.
    await prisma.session.deleteMany({ where: { userId: id } });
    revalidatePath("/usuarios");
    return null;
  });
}
