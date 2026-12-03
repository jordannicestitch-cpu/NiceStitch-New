import { describe, expect, it } from "vitest";
import {
  MAX_PRINT_HEIGHT_IN,
  MAX_PRINT_WIDTH_IN,
  checkPrintSize,
  checkSizes,
  clampPlacement,
  describeSizes,
  fitWithinPressArea,
  sizeTotal,
} from "./dtg";

describe("size breakdown must match the quantity charged", () => {
  it("accepts a breakdown that sums to the quantity", () => {
    expect(checkSizes({ S: 4, M: 10, L: 6 }, 20).ok).toBe(true);
  });

  it("rejects a breakdown that sums to less", () => {
    const result = checkSizes({ S: 4, M: 4 }, 20);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("8");
  });

  it("rejects a breakdown that sums to more", () => {
    expect(checkSizes({ S: 40 }, 20).ok).toBe(false);
  });

  it("rejects an empty breakdown", () => {
    expect(checkSizes({}, 20).ok).toBe(false);
  });

  it("rejects negative and fractional counts", () => {
    expect(checkSizes({ S: -5, M: 25 }, 20).ok).toBe(false);
    expect(checkSizes({ S: 2.5 }, 2.5).ok).toBe(false);
  });
});

describe("helpers", () => {
  it("totals the breakdown", () => {
    expect(sizeTotal({ S: 1, XL: 2, "3XL": 3 })).toBe(6);
  });

  it("describes only the sizes actually ordered, in size order", () => {
    expect(describeSizes({ L: 6, S: 4, M: 10 })).toBe("S×4, M×10, L×6");
  });

  it("describes an empty breakdown as empty", () => {
    expect(describeSizes({})).toBe("");
  });
});


describe("press area limit of 16in x 21in", () => {
  it("accepts a size inside the press", () => {
    expect(checkPrintSize({ widthIn: 11, heightIn: 14 }).ok).toBe(true);
  });

  it("accepts exactly the maximum", () => {
    expect(
      checkPrintSize({ widthIn: MAX_PRINT_WIDTH_IN, heightIn: MAX_PRINT_HEIGHT_IN }).ok,
    ).toBe(true);
  });

  it("rejects too wide and too tall", () => {
    expect(checkPrintSize({ widthIn: 17, heightIn: 10 }).ok).toBe(false);
    expect(checkPrintSize({ widthIn: 10, heightIn: 22 }).ok).toBe(false);
  });

  it("rejects zero and negative", () => {
    expect(checkPrintSize({ widthIn: 0, heightIn: 10 }).ok).toBe(false);
    expect(checkPrintSize({ widthIn: -4, heightIn: 10 }).ok).toBe(false);
  });
});

describe("fitting oversized artwork", () => {
  it("scales a too-wide design down, keeping aspect", () => {
    const fitted = fitWithinPressArea(32, 16);
    expect(fitted.widthIn).toBe(16);
    expect(fitted.heightIn).toBe(8);
  });

  it("scales a too-tall design down, keeping aspect", () => {
    const fitted = fitWithinPressArea(21, 42);
    expect(fitted.heightIn).toBe(21);
    expect(fitted.widthIn).toBe(10.5);
  });

  it("leaves a design that already fits alone", () => {
    expect(fitWithinPressArea(8, 10)).toEqual({ widthIn: 8, heightIn: 10 });
  });

  it("never returns anything bigger than the press", () => {
    for (const [w, h] of [[100, 3], [3, 100], [50, 50], [16, 21]]) {
      const fitted = fitWithinPressArea(w as number, h as number);
      expect(fitted.widthIn).toBeLessThanOrEqual(MAX_PRINT_WIDTH_IN);
      expect(fitted.heightIn).toBeLessThanOrEqual(MAX_PRINT_HEIGHT_IN);
    }
  });
});

describe("placement stays inside the printable area", () => {
  it("pulls artwork back inside when pushed off the right edge", () => {
    const p = clampPlacement({ xIn: 14, yIn: 0, widthIn: 10, heightIn: 10 });
    expect(p.xIn + p.widthIn).toBeLessThanOrEqual(MAX_PRINT_WIDTH_IN);
  });

  it("pulls artwork back inside when pushed off the bottom", () => {
    const p = clampPlacement({ xIn: 0, yIn: 20, widthIn: 5, heightIn: 8 });
    expect(p.yIn + p.heightIn).toBeLessThanOrEqual(MAX_PRINT_HEIGHT_IN);
  });

  it("clamps oversized artwork to the press", () => {
    const p = clampPlacement({ xIn: 0, yIn: 0, widthIn: 40, heightIn: 40 });
    expect(p.widthIn).toBe(MAX_PRINT_WIDTH_IN);
    expect(p.heightIn).toBe(MAX_PRINT_HEIGHT_IN);
  });

  it("never allows a negative origin", () => {
    const p = clampPlacement({ xIn: -5, yIn: -5, widthIn: 4, heightIn: 4 });
    expect(p.xIn).toBe(0);
    expect(p.yIn).toBe(0);
  });
});
