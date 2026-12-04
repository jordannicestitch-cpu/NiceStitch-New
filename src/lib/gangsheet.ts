// Gang sheet builder — shared by the DTF page (browser) and /api/checkout.
//
// The shop prints transfers on 22"-wide film, sold as whole sheets in fixed
// lengths from 4 to 10 yards at a flat rate per yard ($10 standard, $15 rush).
// The price depends only on which sheet you buy and how fast you need it,
// so nesting tightly doesn't lower the price — it decides how much you can fit
// on the sheet you bought, and whether you need the next size up.

export const SHEET_WIDTH_IN = 22;

/**
 * Transfers are sold by the yard, at one of two rates depending on how fast
 * the customer needs them. Every sheet price derives from these.
 */
export const RATES_PER_YARD = {
  standard: 1000,
  rush: 1500,
} as const; // cents

export type TurnaroundId = keyof typeof RATES_PER_YARD;

export const TURNAROUNDS: readonly {
  readonly id: TurnaroundId;
  readonly label: string;
  readonly perYard: number;
}[] = [
  { id: "standard", label: "Standard", perYard: RATES_PER_YARD.standard },
  { id: "rush", label: "Rush", perYard: RATES_PER_YARD.rush },
];

export const DEFAULT_TURNAROUND: TurnaroundId = "standard";

export const INCHES_PER_YARD = 36;

/** The sheet lengths we stock, shortest first. */
export const YARD_LENGTHS = [4, 5, 6, 7, 8, 9, 10] as const;

export type SheetSizeId = `${(typeof YARD_LENGTHS)[number]}yd`;

export type SheetSize = {
  readonly id: SheetSizeId;
  readonly yards: number;
  readonly heightIn: number;
};

/**
 * One source for the whole ladder, so the per-yard rate can never drift out
 * of step with the prices the way a hand-typed table does. Price is computed
 * from the rate rather than stored, so there is nothing to keep in sync.
 */
export const SHEET_SIZES: readonly SheetSize[] = YARD_LENGTHS.map((yards) => ({
  id: `${yards}yd` as SheetSizeId,
  yards,
  heightIn: yards * INCHES_PER_YARD,
}));

export function priceFor(size: SheetSize, turnaround: TurnaroundId): number {
  return size.yards * RATES_PER_YARD[turnaround];
}

/** The id checkout stores for a size-and-turnaround pair, e.g. "6yd_rush". */
export function sheetOptionId(
  sizeId: SheetSizeId,
  turnaround: TurnaroundId,
): string {
  return `${sizeId}_${turnaround}`;
}

/** Every sellable combination, used to build the catalog's option list. */
export const SHEET_OPTIONS: readonly {
  readonly id: string;
  readonly size: SheetSize;
  readonly turnaround: TurnaroundId;
  readonly turnaroundLabel: string;
  readonly price: number;
}[] = SHEET_SIZES.flatMap((size) =>
  TURNAROUNDS.map((t) => ({
    id: sheetOptionId(size.id, t.id),
    size,
    turnaround: t.id,
    turnaroundLabel: t.label,
    price: priceFor(size, t.id),
  })),
);

// Named so lookups have a fallback the type checker can see.
const FALLBACK_SHEET: SheetSize = {
  id: "4yd",
  yards: 4,
  heightIn: 4 * INCHES_PER_YARD,
};

export const SMALLEST_SHEET: SheetSize = SHEET_SIZES[0] ?? FALLBACK_SHEET;

export const LARGEST_SHEET: SheetSize =
  SHEET_SIZES[SHEET_SIZES.length - 1] ?? FALLBACK_SHEET;

/** Nothing can be taller than the longest sheet we sell. */
export const MAX_SHEET_HEIGHT_IN = LARGEST_SHEET.heightIn;

export function sheetSizeById(id: string): SheetSize | null {
  return SHEET_SIZES.find((size) => size.id === id) ?? null;
}

/**
 * The cheapest sheet the arrangement fits on, or null if it doesn't fit any.
 * Drives the "we moved you up a size" prompt in the builder.
 */
export function smallestSheetFor(usedHeightIn: number): SheetSize | null {
  return SHEET_SIZES.find((size) => usedHeightIn <= size.heightIn) ?? null;
}

/** How much of a bought sheet the arrangement actually uses, 0–1. */
export function sheetUtilisation(
  usedHeightIn: number,
  size: SheetSize,
): number {
  if (size.heightIn <= 0) return 0;
  return Math.min(1, Math.max(0, usedHeightIn / size.heightIn));
}

/** Default gap between artwork, and between artwork and the sheet edge. */
export const DEFAULT_MARGIN_IN = 0.125;

/** Resolution bands, matching how a press operator judges a file. */
export const DPI_BANDS = [
  { min: 300, label: "Optimal", tone: "optimal" },
  { min: 250, label: "Good", tone: "good" },
  { min: 200, label: "Low", tone: "low" },
  { min: 0, label: "Too low to print well", tone: "bad" },
] as const;

export type DpiTone = (typeof DPI_BANDS)[number]["tone"];

export type DpiBand = { readonly min: number; readonly label: string; readonly tone: DpiTone };

/** Named so the lookup below has a fallback the type checker can see. */
const WORST_BAND: DpiBand = { min: 0, label: "Too low to print well", tone: "bad" };

export function dpiFor(naturalPx: number, inches: number): number {
  if (inches <= 0) return 0;
  return Math.round(naturalPx / inches);
}

export function dpiBand(dpi: number): DpiBand {
  return DPI_BANDS.find((b) => dpi >= b.min) ?? WORST_BAND;
}

export type SheetItem = {
  readonly id: string;
  readonly widthIn: number;
  readonly heightIn: number;
  /** How many copies of this design to place. */
  readonly qty: number;
};

export type Placement = {
  readonly id: string;
  /** Which copy this is, for keys and labels. */
  readonly copy: number;
  readonly xIn: number;
  readonly yIn: number;
  readonly widthIn: number;
  readonly heightIn: number;
};

export type NestResult = {
  readonly placements: readonly Placement[];
  /** Height actually used, including the bottom margin. */
  readonly usedHeightIn: number;
  /** Items that cannot fit the sheet width even on their own. */
  readonly tooWide: readonly string[];
};

/**
 * Shelf packing, tallest first. Not optimal bin packing — that's NP-hard —
 * but it is deterministic, fast, and gets close enough that the customer can
 * nudge pieces afterwards.
 */
export function autoNest(
  items: readonly SheetItem[],
  marginIn: number = DEFAULT_MARGIN_IN,
): NestResult {
  const margin = Math.max(0, marginIn);
  const usableWidth = SHEET_WIDTH_IN - margin * 2;

  const tooWide: string[] = [];
  const expanded: { id: string; copy: number; w: number; h: number }[] = [];

  for (const item of items) {
    if (item.widthIn > usableWidth) {
      tooWide.push(item.id);
      continue;
    }
    const copies = Math.max(1, Math.floor(item.qty));
    for (let c = 0; c < copies; c++) {
      expanded.push({ id: item.id, copy: c, w: item.widthIn, h: item.heightIn });
    }
  }

  // Tallest first keeps shelves tidy.
  expanded.sort((a, b) => b.h - a.h);

  const placements: Placement[] = [];
  let shelfY = margin;
  let shelfX = margin;
  let shelfHeight = 0;

  for (const piece of expanded) {
    const needsNewShelf = shelfX + piece.w > margin + usableWidth + 1e-9;
    if (needsNewShelf && shelfHeight > 0) {
      shelfY += shelfHeight + margin;
      shelfX = margin;
      shelfHeight = 0;
    }
    placements.push({
      id: piece.id,
      copy: piece.copy,
      xIn: round3(shelfX),
      yIn: round3(shelfY),
      widthIn: piece.w,
      heightIn: piece.h,
    });
    shelfX += piece.w + margin;
    shelfHeight = Math.max(shelfHeight, piece.h);
  }

  const usedHeightIn =
    placements.length === 0 ? 0 : round3(shelfY + shelfHeight + margin);

  return { placements, usedHeightIn, tooWide };
}

/** Height a given arrangement needs, used when pieces are dragged by hand. */
export function heightOf(
  placements: readonly Placement[],
  marginIn: number = DEFAULT_MARGIN_IN,
): number {
  if (placements.length === 0) return 0;
  const bottom = Math.max(...placements.map((p) => p.yIn + p.heightIn));
  return round3(bottom + Math.max(0, marginIn));
}

// --- Pricing -------------------------------------------------------------
// Mirrors the `dtf_transfers` entry in catalog.ts. Kept here too so the
// builder can show a live total without round-tripping to the server; the
// server still recomputes the amount before charging.

export function priceSheets(
  size: SheetSize,
  turnaround: TurnaroundId,
  quantity: number,
): { unit: number; quantity: number; subtotal: number } {
  const qty = Math.max(1, Math.floor(quantity));
  const unit = priceFor(size, turnaround);
  return { unit, quantity: qty, subtotal: unit * qty };
}

function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}
