"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireOperador } from "@/lib/dal";
import { registerTransfer } from "@/lib/inventario/service";
import { guard, type Result } from "@/lib/result";
import { cantidad, fechaOperacion, opcional } from "@/lib/validation";

const trasladoSchema = z.object({
  fromWarehouseId: z.string().min(1, "Elija el almacén de origen."),
  toWarehouseId: z.string().min(1, "Elija el almacén de destino."),
  fecha: fechaOperacion("la fecha del traslado"),
  notas: opcional(500),
  lineas: z
    .array(z.object({ supplyId: z.string().min(1, "Elija el insumo de cada línea."), cantidad }))
    .min(1, "Agregue al menos un insumo al traslado.")
    .max(60, "Demasiadas líneas en un solo traslado."),
});

export async function registrarTraslado(raw: unknown): Promise<Result<{ id: string; number: number }>> {
  const user = await requireOperador();
  return guard(async () => {
    const d = trasladoSchema.parse(raw);
    const r = await registerTransfer(
      {
        fromWarehouseId: d.fromWarehouseId,
        toWarehouseId: d.toWarehouseId,
        date: d.fecha,
        notes: d.notas,
        lines: d.lineas.map((l) => ({ supplyId: l.supplyId, quantity: l.cantidad })),
      },
      user.id,
    );
    revalidatePath("/traslados");
    revalidatePath("/existencias");
    return r;
  });
}
