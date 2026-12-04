// Embroidery digitizing — turning flat artwork into a stitch file.
//
// This is a flat fee regardless of how fiddly the design is, so unlike the
// embroidery stitching itself (which is priced per piece by stitch count and
// stays quote-only) it can be sold online.
//
// Dimensions matter here in a way they don't for printing: a stitch file is
// generated for one specific size and does not scale afterwards, so the size
// the customer gives is part of the order, not a preference.

export const DIGITIZING_PRICE = 3000; // cents

/** Working days, so a Friday order is ready Monday. */
export const DIGITIZING_TURNAROUND_DAYS = 1;

export const MIN_DIMENSION_IN = 0.25;

/**
 * ⚠ ASSUMPTION — the shop hasn't given a maximum design size, and the real
 * limit is the embroidery machine's field, which differs between a flat hoop
 * and a cap frame. 16" is a deliberately generous ceiling that stops nonsense
 * input without rejecting real jobs; it wants replacing with the actual hoop
 * size, at which point the copy should name it.
 */
export const MAX_DIMENSION_IN = 16;

export type DimensionCheck =
  | { readonly ok: true }
  | { readonly ok: false; readonly error: string };

export function checkDimensions(
  widthIn: number,
  heightIn: number,
): DimensionCheck {
  for (const [label, value] of [
    ["Width", widthIn],
    ["Height", heightIn],
  ] as const) {
    if (!Number.isFinite(value) || value <= 0) {
      return { ok: false, error: `${label} must be a number of inches.` };
    }
    if (value < MIN_DIMENSION_IN) {
      return {
        ok: false,
        error: `${label} must be at least ${MIN_DIMENSION_IN}".`,
      };
    }
    if (value > MAX_DIMENSION_IN) {
      return {
        ok: false,
        error: `${label} can be at most ${MAX_DIMENSION_IN}". Tell us in the notes if you need it bigger.`,
      };
    }
  }
  return { ok: true };
}

export function describeDimensions(widthIn: number, heightIn: number): string {
  return `${round2(widthIn)}" wide x ${round2(heightIn)}" tall`;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}
