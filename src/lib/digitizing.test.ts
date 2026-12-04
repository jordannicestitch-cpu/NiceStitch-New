import { describe, expect, it } from "vitest";
import {
  DIGITIZING_PRICE,
  DIGITIZING_TURNAROUND_DAYS,
  MAX_DIMENSION_IN,
  MIN_DIMENSION_IN,
  checkDimensions,
  describeDimensions,
} from "./digitizing";

describe("digitizing terms", () => {
  it("is a flat $30", () => {
    expect(DIGITIZING_PRICE).toBe(3000);
  });

  it("turns around in one working day", () => {
    expect(DIGITIZING_TURNAROUND_DAYS).toBe(1);
  });
});

describe("checking the size asked for", () => {
  it("accepts an ordinary left-chest size", () => {
    expect(checkDimensions(3.5, 2).ok).toBe(true);
  });

  it("accepts the exact bounds", () => {
    expect(checkDimensions(MIN_DIMENSION_IN, MIN_DIMENSION_IN).ok).toBe(true);
    expect(checkDimensions(MAX_DIMENSION_IN, MAX_DIMENSION_IN).ok).toBe(true);
  });

  it("rejects zero and negatives", () => {
    expect(checkDimensions(0, 2).ok).toBe(false);
    expect(checkDimensions(3, -1).ok).toBe(false);
  });

  it("rejects something too small to stitch", () => {
    expect(checkDimensions(0.1, 2).ok).toBe(false);
  });

  it("rejects something past the machine field", () => {
    const result = checkDimensions(20, 4);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toContain("notes");
  });

  it("names which dimension is wrong", () => {
    const tooTall = checkDimensions(4, 40);
    expect(tooTall.ok).toBe(false);
    if (tooTall.ok) return;
    expect(tooTall.error).toContain("Height");
  });

  it("rejects values that aren't numbers", () => {
    expect(checkDimensions(Number.NaN, 2).ok).toBe(false);
    expect(checkDimensions(3, Number.POSITIVE_INFINITY).ok).toBe(false);
  });
});

describe("describing the size for the shop", () => {
  it("reads as width by height", () => {
    expect(describeDimensions(3.5, 2)).toBe('3.5" wide x 2" tall');
  });

  it("trims floating-point noise", () => {
    expect(describeDimensions(0.1 + 0.2, 1)).toBe('0.3" wide x 1" tall');
  });
});
