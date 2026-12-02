"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireOperador } from "@/lib/dal";
import { guard, type Result } from "@/lib/result";
import { CATEGORIES, entero, obligatorio, opcional } from "@/lib/validation";

const insumoSchema = z.object({
  code: obligatorio("El código", 20).transform((c) => c.toUpperCase()),
  name: obligatorio("El nombre", 120),
  presentation: opcional(80),
  unit: obligatorio("La unidad", 20).transform((u) => u.toLowerCase()),
  category: z.enum(CATEGORIES, { error: "Elija la categoría." }),
  minStock: entero("Stock mínimo", 0, 1_000_000),
  vence: z.enum(["SI", "NO"], { error: "Indique si el insumo vence." }),
});

const toData = (d: z.infer<typeof insumoSchema>) => ({
  code: d.code,
  name: d.name,
  presentation: d.presentation,
  unit: d.unit,
  category: d.category,
  minStock: d.minStock,
  tracksExpiry: d.vence === "SI",
});

export async function crearInsumo(_prev: Result<unknown> | null, data: FormData): Promise<Result<{ id: string }>> {
  await requireOperador();
  return guard(async () => {
    const d = insumoSchema.parse(Object.fromEntries(data));
    const s = await prisma.supply.create({ data: toData(d), select: { id: true } });
    revalidatePath("/insumos");
    return s;
  });
}

export async function editarInsumo(id: string, _prev: Result<unknown> | null, data: FormData): Promise<Result<null>> {
  await requireOperador();
  return guard(async () => {
    const d = insumoSchema.parse(Object.fromEntries(data));
    await prisma.supply.update({ where: { id: z.string().min(1).parse(id) }, data: toData(d) });
    revalidatePath("/insumos");
    revalidatePath(`/insumos/${id}`);
    return null;
  });
}

/** Activa o da de baja un insumo. Dado de baja, no aparece en entradas ni salidas; su historia queda. */
export async function cambiarEstadoInsumo(id: string, active: boolean): Promise<Result<null>> {
  await requireOperador();
  return guard(async () => {
    await prisma.supply.update({ where: { id: z.string().min(1).parse(id) }, data: { active: z.boolean().parse(active) } });
    revalidatePath("/insumos");
    revalidatePath(`/insumos/${id}`);
    return null;
  });
}
