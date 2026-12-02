"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireOperador } from "@/lib/dal";
import { registerPurchase } from "@/lib/inventario/service";
import { guard, type Result } from "@/lib/result";
import { cantidad, fechaOperacion, fechaVencimiento, monto, opcional } from "@/lib/validation";

const lineaSchema = z.object({
  supplyId: z.string().min(1, "Elija el insumo de cada línea."),
  lote: z.string().trim().max(40, "El número de lote es demasiado largo."),
  vence: fechaVencimiento,
  cantidad,
  costo: monto("El costo unitario"),
});

const entradaSchema = z.object({
  warehouseId: z.string().min(1, "Elija el almacén."),
  supplierId: z.string().min(1, "Elija el proveedor."),
  fecha: fechaOperacion("la fecha de compra"),
  factura: opcional(40),
  notas: opcional(500),
  lineas: z.array(lineaSchema).min(1, "Agregue al menos un insumo a la entrada.").max(100, "Demasiadas líneas en una sola entrada."),
});

export async function registrarEntrada(raw: unknown): Promise<Result<{ id: string; number: number }>> {
  const user = await requireOperador();
  return guard(async () => {
    const d = entradaSchema.parse(raw);
    const r = await registerPurchase(
      {
        warehouseId: d.warehouseId,
        supplierId: d.supplierId,
        date: d.fecha,
        invoiceNumber: d.factura,
        notes: d.notas,
        lines: d.lineas.map((l) => ({
          supplyId: l.supplyId,
          lotCode: l.lote,
          expiresAt: l.vence,
          quantity: l.cantidad,
          unitCostCents: l.costo,
        })),
      },
      user.id,
    );
    revalidatePath("/entradas");
    revalidatePath("/existencias");
    return r;
  });
}
