// Shared by the DTG order page (browser) and /api/checkout (server).
//
// The price sheet prices *printing*, not garments — there is no blank or
// garment price anywhere on it, and DTF is explicitly "pressed on your shirt".
// So DTG checkout assumes the customer supplies the garments. Anyone who needs
// The shop does not stock blanks at all, so the customer always supplies the
// garments and simply tells us the sizes they're bringing.

export const GARMENT_SIZES = [
  "XS",
  "S",
  "M",
  "L",
  "XL",
  "2XL",
  "3XL",
] as const;

export type GarmentSize = (typeof GARMENT_SIZES)[number];

export type SizeBreakdown = Partial<Record<GarmentSize, number>>;

/**
 * Print locations, and how many prints each one is.
 *
 * ⚠ CONFIRM: the price sheet lists one rate for "Front print, any size" and no
 * separate back-print rate. A front-and-back job is two prints per garment, so
 * it is charged as two — i.e. twice the per-piece rate. If the shop prices a
 * second location differently, change `prints` below (or add an explicit rate).
 */
export const DTG_PRINT_LOCATIONS = [
  { value: "front", label: "Front only", prints: 1, sides: ["front"] },
  { value: "back", label: "Back only", prints: 1, sides: ["back"] },
  {
    value: "front_back",
    label: "Front and back",
    prints: 2,
    sides: ["front", "back"],
  },
] as const;

export type PrintLocation = (typeof DTG_PRINT_LOCATIONS)[number]["value"];
export type PrintSide = "front" | "back";

export function printLocation(value: string) {
  return (
    DTG_PRINT_LOCATIONS.find((l) => l.value === value) ?? DTG_PRINT_LOCATIONS[0]
  );
}

/** Which artwork slots to show for a location — one per side printed. */
export function sidesFor(value: string): readonly PrintSide[] {
  return printLocation(value).sides as readonly PrintSide[];
}

/** How many prints per garment, used to multiply the per-piece rate. */
export function printsFor(value: string): number {
  return printLocation(value).prints;
}

export function sizeTotal(sizes: SizeBreakdown): number {
  return GARMENT_SIZES.reduce((sum, size) => sum + (sizes[size] ?? 0), 0);
}

export type SizeCheck =
  | { readonly ok: true }
  | { readonly ok: false; readonly error: string };

/**
 * The per-size counts have to add up to the quantity being charged, otherwise
 * the shop is told to print a different number of shirts than were paid for.
 */
export function checkSizes(sizes: SizeBreakdown, quantity: number): SizeCheck {
  for (const size of GARMENT_SIZES) {
    const n = sizes[size];
    if (n === undefined) continue;
    if (!Number.isInteger(n) || n < 0 || n > 100_000) {
      return { ok: false, error: `Size ${size} must be a whole number.` };
    }
  }

  const counted = sizeTotal(sizes);
  if (counted === 0) {
    return { ok: false, error: "Add how many of each size you need." };
  }
  if (counted !== quantity) {
    return {
      ok: false,
      error: `Sizes add up to ${counted}, but the order is for ${quantity}. They need to match.`,
    };
  }
  return { ok: true };
}

/** Compact summary for the order email: "S×4, M×10, L×6". */
export function describeSizes(sizes: SizeBreakdown): string {
  return GARMENT_SIZES.filter((s) => (sizes[s] ?? 0) > 0)
    .map((s) => `${s}×${sizes[s]}`)
    .join(", ");
}

// ---------------------------------------------------------------------------
// Print area
//
// The press tops out at 16" x 21", so artwork is clamped to that. These are
// also the numbers the mockup uses to scale the preview, so the on-screen
// proportion matches what actually gets printed.
// ---------------------------------------------------------------------------
export const MAX_PRINT_WIDTH_IN = 16;
export const MAX_PRINT_HEIGHT_IN = 21;

/** Default print width — a common full-front size, comfortably inside the max. */
export const DEFAULT_PRINT_WIDTH_IN = 11;

export type PrintSize = { readonly widthIn: number; readonly heightIn: number };

export type PrintSizeCheck =
  | { readonly ok: true }
  | { readonly ok: false; readonly error: string };

export function checkPrintSize({ widthIn, heightIn }: PrintSize): PrintSizeCheck {
  if (!Number.isFinite(widthIn) || !Number.isFinite(heightIn)) {
    return { ok: false, error: "Enter a print width and height in inches." };
  }
  if (widthIn <= 0 || heightIn <= 0) {
    return { ok: false, error: "Print size must be bigger than zero." };
  }
  if (widthIn > MAX_PRINT_WIDTH_IN || heightIn > MAX_PRINT_HEIGHT_IN) {
    return {
      ok: false,
      error: `Largest we can print is ${MAX_PRINT_WIDTH_IN}" × ${MAX_PRINT_HEIGHT_IN}". Scale the design down to fit.`,
    };
  }
  return { ok: true };
}

/**
 * Fits a width/height inside the press limit while keeping the aspect ratio —
 * used when an uploaded image is bigger than the press can handle.
 */
export function fitWithinPressArea(widthIn: number, heightIn: number): PrintSize {
  if (widthIn <= 0 || heightIn <= 0) {
    return { widthIn: DEFAULT_PRINT_WIDTH_IN, heightIn: DEFAULT_PRINT_WIDTH_IN };
  }
  const scale = Math.min(
    MAX_PRINT_WIDTH_IN / widthIn,
    MAX_PRINT_HEIGHT_IN / heightIn,
    1,
  );
  return {
    widthIn: round2(widthIn * scale),
    heightIn: round2(heightIn * scale),
  };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/** Artwork files the press can actually use. */
export const ARTWORK_ACCEPT = ".png,.jpg,.jpeg,.webp";

/** Where the artwork sits inside the printable area, in inches. */
export type Placement = {
  readonly xIn: number;
  readonly yIn: number;
  readonly widthIn: number;
  readonly heightIn: number;
};

/** Keeps a placement fully inside the press area. */
export function clampPlacement(p: Placement): Placement {
  const widthIn = Math.min(Math.max(p.widthIn, 0.5), MAX_PRINT_WIDTH_IN);
  const heightIn = Math.min(Math.max(p.heightIn, 0.5), MAX_PRINT_HEIGHT_IN);
  return {
    widthIn: round2(widthIn),
    heightIn: round2(heightIn),
    xIn: round2(Math.min(Math.max(p.xIn, 0), MAX_PRINT_WIDTH_IN - widthIn)),
    yIn: round2(Math.min(Math.max(p.yIn, 0), MAX_PRINT_HEIGHT_IN - heightIn)),
  };
}

/** Human-readable placement for the order email. */
export function describePlacement(p: Placement): string {
  return `${p.widthIn}" x ${p.heightIn}", positioned ${p.xIn}" from left and ${p.yIn}" from top of the print area`;
}

/**
 * Garment photos used by the mockup. Both are the same flat-lay pose, so the
 * print-area geometry in ShirtMockup is valid for either.
 */
export const SHIRT_OPTIONS = [
  { value: "white", label: "White", src: "/assets/img/mockups/tee-white.jpg" },
  { value: "black", label: "Black", src: "/assets/img/mockups/tee-black.jpg" },
] as const;

export type ShirtOption = (typeof SHIRT_OPTIONS)[number]["value"];

export function shirtSrc(value: string): string {
  return (
    SHIRT_OPTIONS.find((o) => o.value === value)?.src ?? SHIRT_OPTIONS[0].src
  );
}

export function shirtLabel(value: string): string {
  return (
    SHIRT_OPTIONS.find((o) => o.value === value)?.label ?? value
  );
}
