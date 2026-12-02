import { describe, expect, it } from "vitest";
import { centsToInput, formatBs, lineSubtotalCents, MoneyError, parseAmountToCents, sumCents } from "./money";

describe("parseAmountToCents", () => {
  it.each([
    ["12", 1200],
    ["12,5", 1250],
    ["12.50", 1250],
    ["0,05", 5],
    [" 1250,75 ", 125075],
  ])("%s → %i centavos", (input, cents) => {
    expect(parseAmountToCents(input)).toBe(cents);
  });

  it.each(["", "abc", "1.234,56", "12,345", "-5", "1e3"])("rechaza %s", (input) => {
    expect(() => parseAmountToCents(input)).toThrow(MoneyError);
  });
});

describe("formatBs", () => {
  it("usa punto de miles y coma decimal", () => {
    expect(formatBs(123456)).toBe("Bs 1.234,56");
    expect(formatBs(5)).toBe("Bs 0,05");
    expect(formatBs(0)).toBe("Bs 0,00");
    expect(formatBs(-1050)).toBe("-Bs 10,50");
  });

  it("rechaza montos que no son enteros", () => {
    expect(() => formatBs(1.5)).toThrow(MoneyError);
  });
});

describe("centsToInput", () => {
  it("vuelve al formato del formulario", () => {
    expect(centsToInput(125050)).toBe("1250,50");
    expect(centsToInput(5)).toBe("0,05");
    expect(parseAmountToCents(centsToInput(98765))).toBe(98765);
  });
});

describe("lineSubtotalCents y sumCents", () => {
  it("multiplica en enteros", () => {
    expect(lineSubtotalCents(3, 1999)).toBe(5997);
  });

  it("rechaza cantidad no entera o precio negativo", () => {
    expect(() => lineSubtotalCents(1.5, 100)).toThrow(MoneyError);
    expect(() => lineSubtotalCents(0, 100)).toThrow(MoneyError);
    expect(() => lineSubtotalCents(2, -1)).toThrow(MoneyError);
  });

  it("suma sin pasar por float", () => {
    expect(sumCents([10, 20, 30])).toBe(60);
    expect(sumCents([])).toBe(0);
  });

  it("avisa si el resultado se pasa del rango seguro", () => {
    expect(() => sumCents([Number.MAX_SAFE_INTEGER, 1])).toThrow(MoneyError);
  });
});
