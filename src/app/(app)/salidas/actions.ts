"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { formatDateBo } from "@/lib/fechas";
import { requireOperador } from "@/lib/dal";
import { InventoryError } from "@/lib/inventario/fefo";
import { normalizeTicket } from "@/lib/inventario/rules";
import { ticketWarning } from "@/lib/inventario/salidas";
import { DuplicateTicketError, findTicketUses, registerDispatch } from "@/lib/inventario/service";
import { guard, type Result } from "@/lib/result";
import { RECIPIENTS, cantidad, fechaOperacion, idOpcional, obligatorio, opcional } from "@/lib/validation";

const salidaSchema = z.object({
  warehouseId: z.string().min(1, "Elija el almacén."),
  ficha: obligatorio("El número de ficha", 30),
  fechaFicha: fechaOperacion("la fecha de la ficha"),
  fecha: fechaOperacion("la fecha de entrega"),
  tipo: z.enum(RECIPIENTS, { error: "Indique si es estudiante o paciente." }),
  nombre: obligatorio("El nombre del estudiante o paciente", 120),
  practiceId: idOpcional,
  teacherId: idOpcional,
  subjectId: idOpcional,
  notas: opcional(500),
  lineas: z
    .array(z.object({ supplyId: z.string().min(1, "Elija el insumo de cada línea."), cantidad }))
    .min(1, "Agregue al menos un insumo a la salida.")
    .max(60, "Demasiadas líneas en una sola salida."),
});

export type SalidaResult = Result<{ id: string; number: number }> & { repetida?: { id: string; number: number } };

export async function registrarSalida(raw: unknown): Promise<SalidaResult> {
  const user = await requireOperador();
  let repetida: { id: string; number: number } | undefined;
  const r = await guard(async () => {
    const d = salidaSchema.parse(raw);
    try {
      return await registerDispatch(
        {
          warehouseId: d.warehouseId,
          ticketNumber: d.ficha,
          ticketDate: d.fechaFicha,
          date: d.fecha,
          recipientType: d.tipo,
          recipientName: d.nombre,
          practiceId: d.practiceId,
          teacherId: d.teacherId,
          subjectId: d.subjectId,
          notes: d.notas,
          lines: d.lineas.map((l) => ({ supplyId: l.supplyId, quantity: l.cantidad })),
        },
        user.id,
      );
    } catch (e) {
      if (e instanceof DuplicateTicketError) repetida = { id: e.existing.id, number: e.existing.number };
      throw e;
    }
  });
  if (r.ok) {
    revalidatePath("/salidas");
    revalidatePath("/existencias");
  }
  return repetida ? { ...r, repetida } : r;
}

export type AvisoFicha = {
  ficha: string;
  repetida: { id: string; number: number; fecha: string } | null;
  otros: { id: string; number: number; almacen: string; fecha: string }[];
};

/** Aviso en vivo mientras se escribe la ficha: ¿ya se entregó en este almacén o en otro? */
export async function consultarFicha(warehouseId: string, ficha: string): Promise<Result<AvisoFicha>> {
  await requireOperador();
  return guard(async () => {
    if (!ficha.trim()) throw new InventoryError("Escriba el número de la ficha.");
    const t = normalizeTicket(ficha);
    const w = ticketWarning(await findTicketUses(t), z.string().min(1).parse(warehouseId));
    return {
      ficha: t,
      repetida: w.duplicate ? { id: w.duplicate.id, number: w.duplicate.number, fecha: formatDateBo(w.duplicate.date) } : null,
      otros: w.elsewhere.map((o) => ({ id: o.id, number: o.number, almacen: o.warehouseName, fecha: formatDateBo(o.date) })),
    };
  });
}
