// Shared by the DTG order page (browser) and /api/checkout (server).
//
// The price sheet prices *printing*, not garments — there is no blank or
// garment price anywhere on it, and DTF is explicitly "pressed on your shirt".
// So DTG checkout assumes the customer supplies the garments. Anyone who needs
// blanks is routed to a quote instead of being charged a price we don't have.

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

export const DTG_PLACEMENTS = [
  { value: "front", label: "Front" },
  { value: "back", label: "Back" },
  { value: "front_back", label: "Front and back" },
] as const;

/**
 * The sheet prices DTG as "Front print, any size" with no back-print rate, so
 * a second location is not something we can price automatically.
 */
export const PLACEMENT_NEEDS_QUOTE = new Set<string>(["back", "front_back"]);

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
