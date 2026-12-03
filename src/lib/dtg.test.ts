import { describe, expect, it } from "vitest";
import { checkSizes, describeSizes, sizeTotal } from "./dtg";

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
