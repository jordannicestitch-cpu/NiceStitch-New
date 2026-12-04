import { describe, expect, it } from "vitest";
import {
  DEFAULT_MARGIN_IN,
  LARGEST_SHEET,
  MAX_SHEET_HEIGHT_IN,
  RATES_PER_YARD,
  priceFor,
  SHEET_SIZES,
  SHEET_WIDTH_IN,
  SMALLEST_SHEET,
  autoNest,
  dpiBand,
  dpiFor,
  heightOf,
  priceSheets,
  sheetSizeById,
  sheetUtilisation,
  smallestSheetFor,
  type SheetItem,
} from "./gangsheet";

const item = (id: string, w: number, h: number, qty = 1): SheetItem => ({
  id,
  widthIn: w,
  heightIn: h,
  qty,
});

describe("nesting onto a 22in sheet", () => {
  it("places a single design and reports its height plus margins", () => {
    const r = autoNest([item("a", 10, 8)], 0.125);
    expect(r.placements).toHaveLength(1);
    expect(r.usedHeightIn).toBeCloseTo(8 + 0.25, 3);
  });

  it("puts two narrow designs side by side rather than stacking", () => {
    const r = autoNest([item("a", 10, 6), item("b", 10, 6)], 0.125);
    const [first, second] = r.placements;
    expect(first!.yIn).toBeCloseTo(second!.yIn, 3);
    expect(r.usedHeightIn).toBeLessThan(8);
  });

  it("starts a new shelf when the row is full", () => {
    const r = autoNest([item("a", 12, 5), item("b", 12, 5)], 0.125);
    const ys = r.placements.map((p) => p.yIn);
    expect(new Set(ys).size).toBe(2);
  });

  it("expands quantity into separate placements", () => {
    const r = autoNest([item("a", 4, 4, 6)], 0.125);
    expect(r.placements).toHaveLength(6);
  });

  it("never places anything outside the sheet width", () => {
    const r = autoNest(
      [item("a", 7, 3, 9), item("b", 5, 4, 4), item("c", 10, 2, 3)],
      DEFAULT_MARGIN_IN,
    );
    for (const p of r.placements) {
      expect(p.xIn).toBeGreaterThanOrEqual(0);
      expect(p.xIn + p.widthIn).toBeLessThanOrEqual(SHEET_WIDTH_IN + 1e-6);
    }
  });

  it("never overlaps two placements", () => {
    const r = autoNest(
      [item("a", 6, 4, 5), item("b", 8, 3, 4), item("c", 5, 5, 3)],
      DEFAULT_MARGIN_IN,
    );
    const ps = r.placements;
    for (let i = 0; i < ps.length; i++) {
      for (let j = i + 1; j < ps.length; j++) {
        const a = ps[i]!;
        const b = ps[j]!;
        const apart =
          a.xIn + a.widthIn <= b.xIn + 1e-6 ||
          b.xIn + b.widthIn <= a.xIn + 1e-6 ||
          a.yIn + a.heightIn <= b.yIn + 1e-6 ||
          b.yIn + b.heightIn <= a.yIn + 1e-6;
        expect(apart).toBe(true);
      }
    }
  });

  it("flags artwork wider than the sheet instead of placing it", () => {
    const r = autoNest([item("huge", 30, 5), item("ok", 5, 5)], 0.125);
    expect(r.tooWide).toEqual(["huge"]);
    expect(r.placements).toHaveLength(1);
  });

  it("is empty for no items", () => {
    const r = autoNest([], 0.125);
    expect(r.placements).toHaveLength(0);
    expect(r.usedHeightIn).toBe(0);
  });

  it("nests tighter than stacking everything in a column", () => {
    const items = [item("a", 7, 5), item("b", 7, 5), item("c", 7, 5)];
    const nested = autoNest(items, 0.125).usedHeightIn;
    const stacked = 5 * 3;
    expect(nested).toBeLessThan(stacked);
  });
});

describe("height of a hand-arranged sheet", () => {
  it("measures to the lowest edge plus margin", () => {
    expect(
      heightOf(
        [
          { id: "a", copy: 0, xIn: 0, yIn: 0, widthIn: 4, heightIn: 4 },
          { id: "b", copy: 0, xIn: 5, yIn: 10, widthIn: 4, heightIn: 6 },
        ],
        0.125,
      ),
    ).toBeCloseTo(16.125, 3);
  });

  it("is zero when nothing is placed", () => {
    expect(heightOf([], 0.125)).toBe(0);
  });
});

describe("the sheet sizes we sell", () => {
  it("runs 4 to 10 yards, shortest first", () => {
    expect(SHEET_SIZES.map((s) => s.yards)).toEqual([4, 5, 6, 7, 8, 9, 10]);
  });

  it("is 36 inches to the yard", () => {
    for (const size of SHEET_SIZES) {
      expect(size.heightIn).toBe(size.yards * 36);
    }
  });

  it("charges $10 a yard standard and $15 rush", () => {
    expect(RATES_PER_YARD.standard).toBe(1000);
    expect(RATES_PER_YARD.rush).toBe(1500);
  });

  it("prices every sheet at the per-yard rate times its length", () => {
    for (const size of SHEET_SIZES) {
      expect(priceFor(size, "standard")).toBe(size.yards * 1000);
      expect(priceFor(size, "rush")).toBe(size.yards * 1500);
    }
  });

  it("runs $40 at 4 yards up to $100 at 10, standard", () => {
    expect(SHEET_SIZES.map((s) => priceFor(s, "standard"))).toEqual([
      4000, 5000, 6000, 7000, 8000, 9000, 10000,
    ]);
  });

  it("runs $60 at 4 yards up to $150 at 10, rush", () => {
    expect(SHEET_SIZES.map((s) => priceFor(s, "rush"))).toEqual([
      6000, 7500, 9000, 10500, 12000, 13500, 15000,
    ]);
  });

  it("always charges more to rush the same sheet", () => {
    for (const size of SHEET_SIZES) {
      expect(priceFor(size, "rush")).toBeGreaterThan(
        priceFor(size, "standard"),
      );
    }
  });

  it("caps the sheet at the longest one we sell", () => {
    expect(MAX_SHEET_HEIGHT_IN).toBe(LARGEST_SHEET.heightIn);
    expect(MAX_SHEET_HEIGHT_IN).toBe(360);
  });

  it("looks a size up by id, and rejects one we don't stock", () => {
    expect(sheetSizeById("6yd")?.heightIn).toBe(216);
    expect(sheetSizeById("3yd")).toBeNull();
  });
});

describe("choosing the cheapest sheet that fits", () => {
  it("puts a short arrangement on the smallest sheet", () => {
    expect(smallestSheetFor(12)?.id).toBe("4yd");
  });

  it("stays on a sheet that is exactly full", () => {
    expect(smallestSheetFor(144)?.id).toBe("4yd");
  });

  it("moves up a size one inch over", () => {
    expect(smallestSheetFor(145)?.id).toBe("5yd");
  });

  it("has nothing to offer past the longest sheet", () => {
    expect(smallestSheetFor(361)).toBeNull();
  });

  it("puts an empty sheet on the smallest size", () => {
    expect(smallestSheetFor(0)?.id).toBe("4yd");
  });
});

describe("how much of the sheet gets used", () => {
  it("reports the fraction used", () => {
    expect(sheetUtilisation(72, SMALLEST_SHEET)).toBeCloseTo(0.5, 5);
  });

  it("never exceeds a full sheet, even when the artwork overflows", () => {
    expect(sheetUtilisation(500, SMALLEST_SHEET)).toBe(1);
  });

  it("is zero for an empty sheet", () => {
    expect(sheetUtilisation(0, SMALLEST_SHEET)).toBe(0);
  });
});

describe("pricing by the sheet", () => {
  it("charges the sheet price once for a single sheet", () => {
    expect(priceSheets(SMALLEST_SHEET, "standard", 1).subtotal).toBe(4000);
  });

  it("multiplies by the number of sheets, with no quantity break", () => {
    expect(priceSheets(SMALLEST_SHEET, "standard", 10).subtotal).toBe(40000);
  });

  it("carries the rush rate through to the subtotal", () => {
    expect(priceSheets(SMALLEST_SHEET, "rush", 3).subtotal).toBe(3 * 6000);
  });

  it("treats a nonsense quantity as one sheet", () => {
    expect(priceSheets(SMALLEST_SHEET, "standard", 0).quantity).toBe(1);
    expect(priceSheets(SMALLEST_SHEET, "standard", -4).quantity).toBe(1);
  });

  it("costs more for a longer sheet", () => {
    expect(priceSheets(LARGEST_SHEET, "standard", 1).subtotal).toBeGreaterThan(
      priceSheets(SMALLEST_SHEET, "standard", 1).subtotal,
    );
  });
});

describe("resolution banding", () => {
  it("computes dpi from pixels over inches", () => {
    expect(dpiFor(1200, 4)).toBe(300);
    expect(dpiFor(600, 4)).toBe(150);
  });

  it("bands match what a press operator would accept", () => {
    expect(dpiBand(400).tone).toBe("optimal");
    expect(dpiBand(300).tone).toBe("optimal");
    expect(dpiBand(260).tone).toBe("good");
    expect(dpiBand(210).tone).toBe("low");
    expect(dpiBand(90).tone).toBe("bad");
  });

  it("treats a zero-size placement as zero dpi rather than dividing by zero", () => {
    expect(dpiFor(1200, 0)).toBe(0);
  });
});
