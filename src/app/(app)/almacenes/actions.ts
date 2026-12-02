"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/dal";
import { InventoryError } from "@/lib/inventario/fefo";
import { guard, type Result } from "@/lib/result";
import { obligatorio } from "@/lib/validation";

export async function renombrarAlmacen(id: string, _prev: Result<unknown> | null, data: FormData): Promise<Result<null>> {
  await requireAdmin();
  return guard(async () => {
    const name = obligatorio("El nombre del almacén", 60).parse(data.get("name"));
    await prisma.warehouse.update({ where: { id: z.string().min(1).parse(id) }, data: { name } });
    revalidatePath("/almacenes");
    return null;
  });
}

/**
 * Activa o desactiva un almacén. No se desactiva con existencias: primero hay
 * que trasladarlas (si no, quedarían fuera de las alertas y de las salidas).
 */
export async function cambiarEstadoAlmacen(id: string, active: boolean): Promise<Result<null>> {
  await requireAdmin();
  return guard(async () => {
    const wid = z.string().min(1).parse(id);
    if (!z.boolean().parse(active)) {
      const { _sum } = await prisma.stock.aggregate({ where: { warehouseId: wid }, _sum: { quantity: true } });
      if ((_sum.quantity ?? 0) > 0) {
        throw new InventoryError("Este almacén todavía tiene existencias: trasládelas a otro almacén antes de desactivarlo.");
      }
      const activos = await prisma.warehouse.count({ where: { active: true, id: { not: wid } } });
      if (activos === 0) throw new InventoryError("Debe quedar al menos un almacén activo.");
    }
    await prisma.warehouse.update({ where: { id: wid }, data: { active } });
    revalidatePath("/almacenes");
    return null;
  });
}
