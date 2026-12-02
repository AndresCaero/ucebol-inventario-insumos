/**
 * Alertas de vencimiento (30 / 60 / 90 días) y de stock mínimo. Los días se
 * cuentan por fecha calendario de La Paz, no por horas.
 */
import { parseDateInput, toLaPazDateString } from "@/lib/fechas";

const DAY_MS = 24 * 60 * 60 * 1000;

const dayNumber = (day: string) => Date.parse(`${parseDateInput(day)}T00:00:00Z`) / DAY_MS;

/** Días desde `today` hasta el vencimiento (negativo si ya venció; 0 si vence hoy). */
export function daysUntil(expiresAt: Date, today: string): number {
  return dayNumber(toLaPazDateString(expiresAt)) - dayNumber(today);
}

/**
 * Grupo de alerta: VENCIDO (ya pasó), 30 (vence en 0 a 30 días), 60 (31 a 60),
 * 90 (61 a 90), OK (más de 90) o SIN (no vence).
 */
export type ExpiryBucket = "VENCIDO" | "30" | "60" | "90" | "OK" | "SIN";

export function expiryBucket(expiresAt: Date | null, today: string): ExpiryBucket {
  if (!expiresAt) return "SIN";
  const days = daysUntil(expiresAt, today);
  if (days < 0) return "VENCIDO";
  if (days <= 30) return "30";
  if (days <= 60) return "60";
  if (days <= 90) return "90";
  return "OK";
}

/** ¿El total quedó en el stock mínimo o por debajo? Sin mínimo (0) no hay alerta. */
export function isBelowMin(total: number, minStock: number): boolean {
  return minStock > 0 && total <= minStock;
}
