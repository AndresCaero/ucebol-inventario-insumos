"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireOperador } from "@/lib/dal";
import { registerAdjustment } from "@/lib/inventario/service";
import { guard, type Result } from "@/lib/result";
import { REASONS, entero, fechaOperacion, opcional } from "@/lib/validation";

const ajusteSchema = z.object({
  warehouseId: z.string().min(1, "Elija el almacén."),
  motivo: z.enum(REASONS, { error: "Elija el motivo del ajuste." }),
  fecha: fechaOperacion("la fecha del ajuste"),
  notas: opcional(500),
  lineas: z
    .array(
      z.object({
        lotId: z.string().min(1),
        contado: entero("La cantidad contada", 0, 1_000_000),
        sistema: z.number().int().min(0),
      }),
    )
    .min(1, "Elija al menos un lote para el ajuste.")
    .max(1000, "Demasiados lotes en un solo ajuste."),
});

export async function registrarAjuste(raw: unknown): Promise<Result<{ id: string; number: number; changed: number }>> {
  const user = await requireOperador();
  return guard(async () => {
    const d = ajusteSchema.parse(raw);
    const r = await registerAdjustment(
      {
        warehouseId: d.warehouseId,
        reason: d.motivo,
        date: d.fecha,
        notes: d.notas,
        lines: d.lineas.map((l) => ({ lotId: l.lotId, countedQuantity: l.contado, expectedSystem: l.sistema })),
      },
      user.id,
    );
    revalidatePath("/ajustes");
    revalidatePath("/existencias");
    return r;
  });
}
