import { describe, expect, it } from "vitest";
import { daysUntil, expiryBucket, isBelowMin } from "./vencimiento";

const d = (day: string) => new Date(`${day}T12:00:00-04:00`);
const HOY = "2026-12-02";

describe("daysUntil", () => {
  it("cuenta días calendario de La Paz", () => {
    expect(daysUntil(d("2026-12-02"), HOY)).toBe(0);
    expect(daysUntil(d("2026-12-03"), HOY)).toBe(1);
    expect(daysUntil(d("2026-11-30"), HOY)).toBe(-2);
    expect(daysUntil(d("2027-12-02"), HOY)).toBe(365);
  });

  it("no depende de la hora", () => {
    expect(daysUntil(new Date("2026-12-03T00:30:00-04:00"), HOY)).toBe(1);
    expect(daysUntil(new Date("2026-12-03T23:30:00-04:00"), HOY)).toBe(1);
  });
});

describe("expiryBucket", () => {
  it.each([
    ["2026-12-01", "VENCIDO"],
    ["2026-12-02", "30"],
    ["2027-01-01", "30"],
    ["2027-01-02", "60"],
    ["2027-01-31", "60"],
    ["2027-02-01", "90"],
    ["2027-03-02", "90"],
    ["2027-03-03", "OK"],
  ] as const)("vence %s → %s", (day, bucket) => {
    expect(expiryBucket(d(day), HOY)).toBe(bucket);
  });

  it("sin vencimiento", () => {
    expect(expiryBucket(null, HOY)).toBe("SIN");
  });
});

describe("isBelowMin", () => {
  it("avisa cuando el total queda en el mínimo o por debajo", () => {
    expect(isBelowMin(9, 10)).toBe(true);
    expect(isBelowMin(10, 10)).toBe(true);
    expect(isBelowMin(11, 10)).toBe(false);
  });

  it("sin mínimo definido (0) no avisa", () => {
    expect(isBelowMin(0, 0)).toBe(false);
  });
});
