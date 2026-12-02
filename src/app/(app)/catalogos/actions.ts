"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireOperador } from "@/lib/dal";
import { guard, type Result } from "@/lib/result";
import { obligatorio, opcional } from "@/lib/validation";

export type TipoCatalogo = "proveedor" | "practica" | "docente" | "materia";
const TIPOS = ["proveedor", "practica", "docente", "materia"] as const;

const proveedorSchema = z.object({
  name: obligatorio("El nombre del proveedor", 120),
  nit: opcional(20),
  phone: opcional(30),
});

const nombreSchema = z.object({ name: obligatorio("El nombre", 120) });

/** Crea un registro de catálogo. El proveedor tiene NIT y teléfono; el resto, solo nombre. */
export async function crearCatalogo(tipo: TipoCatalogo, _prev: Result<unknown> | null, data: FormData): Promise<Result<null>> {
  await requireOperador();
  return guard(async () => {
    const t = z.enum(TIPOS).parse(tipo);
    const raw = Object.fromEntries(data);
    if (t === "proveedor") {
      await prisma.supplier.create({ data: proveedorSchema.parse(raw) });
    } else {
      const { name } = nombreSchema.parse(raw);
      if (t === "practica") await prisma.practice.create({ data: { name } });
      if (t === "docente") await prisma.teacher.create({ data: { name } });
      if (t === "materia") await prisma.subject.create({ data: { name } });
    }
    revalidatePath("/catalogos");
    return null;
  });
}

export async function cambiarEstadoCatalogo(tipo: TipoCatalogo, id: string, active: boolean): Promise<Result<null>> {
  await requireOperador();
  return guard(async () => {
    const t = z.enum(TIPOS).parse(tipo);
    const where = { id: z.string().min(1).parse(id) };
    const data = { active: z.boolean().parse(active) };
    if (t === "proveedor") await prisma.supplier.update({ where, data });
    if (t === "practica") await prisma.practice.update({ where, data });
    if (t === "docente") await prisma.teacher.update({ where, data });
    if (t === "materia") await prisma.subject.update({ where, data });
    revalidatePath("/catalogos");
    return null;
  });
}
