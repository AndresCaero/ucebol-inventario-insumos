import { describe, expect, it } from "vitest";
import { cantidad, entero } from "./validation";

describe("entero", () => {
  const contado = entero("La cantidad contada", 0, 1000);

  it("acepta 0 escrito a propósito", () => {
    expect(contado.parse("0")).toBe(0);
    expect(contado.parse(" 12 ")).toBe(12);
  });

  it("un campo vacío NO es 0: es un error", () => {
    expect(contado.safeParse("").success).toBe(false);
    expect(contado.safeParse("   ").success).toBe(false);
    expect(contado.safeParse(undefined).success).toBe(false);
  });

  it("rechaza decimales, negativos y texto", () => {
    expect(contado.safeParse("2.5").success).toBe(false);
    expect(contado.safeParse("-1").success).toBe(false);
    expect(contado.safeParse("abc").success).toBe(false);
  });
});

describe("cantidad", () => {
  it("debe ser al menos 1", () => {
    expect(cantidad.safeParse("0").success).toBe(false);
    expect(cantidad.parse("3")).toBe(3);
  });
});
