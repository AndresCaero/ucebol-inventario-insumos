/**
 * Dinero en bolivianos. Los montos son enteros en centavos; nunca `float`.
 * La clínica compra en Bs: no hay moneda extranjera ni tipo de cambio.
 */

export class MoneyError extends Error {}

const GROUPING = new Intl.NumberFormat("es-BO", { useGrouping: true, maximumFractionDigits: 0 });

function assertCents(value: number, label = "El monto"): void {
  if (!Number.isSafeInteger(value)) throw new MoneyError(`${label} debe ser un entero en centavos.`);
}

function toSafeNumber(value: bigint): number {
  if (value > BigInt(Number.MAX_SAFE_INTEGER) || value < BigInt(Number.MIN_SAFE_INTEGER)) {
    throw new MoneyError("El monto es demasiado grande.");
  }
  return Number(value);
}

/**
 * Lee un monto escrito por la persona ("1234,56" o "1234.56") y lo devuelve en
 * centavos. Sin separador de miles para evitar ambigüedades.
 */
export function parseAmountToCents(input: string): number {
  const match = /^(\d+)(?:[.,](\d{1,2}))?$/.exec(input.trim());
  if (!match) throw new MoneyError("Monto inválido: escriba solo números y hasta 2 decimales, p. ej. 1250,50.");
  const [, whole, fraction = ""] = match;
  return toSafeNumber(BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0")));
}

/** 123456 → "Bs 1.234,56" */
export function formatBs(cents: number): string {
  assertCents(cents);
  const negative = cents < 0;
  const abs = BigInt(Math.abs(cents));
  const whole = GROUPING.format(abs / 100n);
  const fraction = String(abs % 100n).padStart(2, "0");
  return `${negative ? "-" : ""}Bs ${whole},${fraction}`;
}

/** Centavos → texto para un campo de formulario ("1250,50"). */
export function centsToInput(cents: number): string {
  assertCents(cents);
  return `${Math.trunc(cents / 100)},${String(Math.abs(cents % 100)).padStart(2, "0")}`;
}

/** Cantidad × costo unitario, ambos enteros. */
export function lineSubtotalCents(quantity: number, unitCents: number): number {
  if (!Number.isSafeInteger(quantity) || quantity <= 0) throw new MoneyError("La cantidad debe ser un entero mayor a 0.");
  assertCents(unitCents, "El costo unitario");
  if (unitCents < 0) throw new MoneyError("El costo unitario no puede ser negativo.");
  return toSafeNumber(BigInt(quantity) * BigInt(unitCents));
}

export function sumCents(values: readonly number[]): number {
  let total = 0n;
  for (const v of values) {
    assertCents(v);
    total += BigInt(v);
  }
  return toSafeNumber(total);
}
