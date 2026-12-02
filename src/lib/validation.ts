/**
 * Validación de formularios (zod). Los montos llegan como texto ("1250,50") y
 * salen en centavos; las fechas salen como instante (hora de Bolivia). Nunca
 * pasan por `float`.
 */
import { z } from "zod";
import { operationDate, parseDateInput } from "@/lib/fechas";
import { parseAmountToCents } from "@/lib/money";

const errorMessage = (e: unknown) => (e instanceof Error ? e.message : "Dato inválido.");

export const monto = (campo = "El monto") =>
  z.string({ error: `${campo} es obligatorio.` }).transform((value, ctx) => {
    try {
      return parseAmountToCents(value);
    } catch (e) {
      ctx.addIssue({ code: "custom", message: `${campo}: ${errorMessage(e)}` });
      return z.NEVER;
    }
  });

/** Fecha de una operación (no puede ser futura). Hoy → la hora actual; otro día → mediodía de La Paz. */
export const fechaOperacion = (campo = "la fecha") =>
  z.string({ error: `Elija ${campo}.` }).transform((value, ctx) => {
    try {
      return operationDate(value);
    } catch (e) {
      ctx.addIssue({ code: "custom", message: errorMessage(e) });
      return z.NEVER;
    }
  });

export const fechaDia = z.string().transform((value, ctx) => {
  try {
    return parseDateInput(value);
  } catch (e) {
    ctx.addIssue({ code: "custom", message: errorMessage(e) });
    return z.NEVER;
  }
});

/** Fecha de vencimiento (puede ser futura); "" → null. Se guarda al mediodía de La Paz. */
export const fechaVencimiento = z
  .string()
  .optional()
  .transform((value, ctx) => {
    if (!value) return null;
    try {
      return new Date(`${parseDateInput(value)}T12:00:00-04:00`);
    } catch (e) {
      ctx.addIssue({ code: "custom", message: errorMessage(e) });
      return z.NEVER;
    }
  });

export const obligatorio = (campo: string, max = 120) =>
  z
    .string({ error: `${campo} es obligatorio.` })
    .trim()
    .min(1, `${campo} es obligatorio.`)
    .max(max, `${campo} es demasiado largo.`);

export const opcional = (max = 300) =>
  z
    .string()
    .trim()
    .max(max, "Texto demasiado largo.")
    .optional()
    .transform((v) => (v ? v : null));

/**
 * Entero escrito como texto, con mínimo y máximo. Un campo vacío es un error,
 * nunca 0 (en un conteo, "vacío" no puede significar "no hay").
 */
export const entero = (campo: string, min: number, max: number) =>
  z.preprocess(
    (v) => (v === undefined || v === null || (typeof v === "string" && v.trim() === "") ? Number.NaN : v),
    z.coerce
      .number({ error: `${campo}: escriba un número.` })
      .int(`${campo}: escriba un número entero.`)
      .min(min, `${campo}: el mínimo es ${min}.`)
      .max(max, `${campo}: el máximo es ${max}.`),
  );

export const cantidad = entero("La cantidad", 1, 1_000_000);

/** id elegido de una lista ("" → null). */
export const idOpcional = z
  .string()
  .optional()
  .transform((v) => (v ? v : null));

export const CATEGORIES = ["MEDICO", "ODONTOLOGICO"] as const;
export const RECIPIENTS = ["ESTUDIANTE", "PACIENTE"] as const;
export const REASONS = ["CONTEO", "VENCIDO", "MERMA", "OTRO"] as const;
export const ROLES = ["RESPONSABLE", "ADMINISTRACION", "AUDITORIA"] as const;

/** Casilla de formulario ("on" / "true" → true). */
export const casilla = z
  .union([z.string(), z.boolean()])
  .optional()
  .transform((v) => v === true || v === "on" || v === "true");
