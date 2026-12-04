// Server-authoritative product catalog, transcribed from the shop price sheet.
//
// SECURITY: the browser only ever submits *selections* (what service, how many,
// which options). Every amount charged is computed here, on the server, from
// these constants. Nothing price-shaped is accepted from the client, so a
// tampered request cannot change what Stripe charges.
//
// Services deliberately NOT sold online (they stay quote-only):
//   - Embroidery stitching — price depends on stitch count. (Digitizing, the
//     one-off charge for making the stitch file, IS sold: it is a flat fee.)
//   - UV DTF      — no published price
//   - Online store builds — quoted as a $800–$1,200 range, not a fixed price
//   - Print on demand — "ask us"

import { DIGITIZING_PRICE } from "./digitizing";
import { SHEET_OPTIONS, SHEET_WIDTH_IN } from "./gangsheet";

export type Money = number; // always integer cents

/** Everything on the site is priced in USD. */
export const CURRENCY = "usd";

/**
 * Screen printing minimum, confirmed by the shop. The price sheet only says
 * "Minimums apply" — this is the number behind that line. Note it is not the
 * same as the 25+ bulk tier break, which applies to the other services.
 */
export const SCREEN_PRINT_MIN_QTY = 12;

/**
 * DTF gang sheets are sold as whole 22"-wide sheets in fixed lengths, priced
 * at a flat rate per yard — $10 standard, $15 rush. The ladder lives in
 * gangsheet.ts and is imported rather than restated here — two copies of a
 * price table is how the per-yard rate drifts without anyone noticing.
 */

/** The quantity at which per-piece apparel pricing drops to the bulk tier. */
const BULK_TIER_MIN_QTY = 25;

export type OptionChoice = {
  readonly value: string;
  readonly label: string;
};

export type Product =
  | {
      readonly kind: "per_piece";
      readonly id: string;
      readonly name: string;
      readonly blurb: string;
      /** Option that changes the rate (placement, color count, turnaround). */
      readonly option: { readonly label: string; readonly choices: readonly OptionChoice[] };
      readonly minQty: number;
      /** What one unit is called, when "piece" would be wrong. */
      readonly unitNoun?: string;
      /** cents per piece, by option value then tier */
      readonly rates: Readonly<Record<string, { readonly standard: Money; readonly bulk: Money | null }>>;
      readonly note?: string;
    }
  | {
      readonly kind: "fixed";
      readonly id: string;
      readonly name: string;
      readonly blurb: string;
      readonly price: Money;
      readonly note?: string;
    };

export const PRODUCTS: readonly Product[] = [
  {
    kind: "per_piece",
    id: "dtg",
    name: "DTG Printing",
    blurb: "Direct to garment. Full color, no setup fees. Front print, any size.",
    option: {
      label: "Turnaround",
      choices: [
        { value: "next_day", label: "Next day" },
        { value: "same_day", label: "Same day" },
      ],
    },
    minQty: 1,
    rates: {
      // The sheet lists no 25+ same-day rate, so same-day has no bulk tier and
      // stays at its per-piece price however many are ordered.
      next_day: { standard: 2500, bulk: 1500 },
      same_day: { standard: 3500, bulk: null },
    },
    note: "No minimum. 25+ pieces drops to $15 each on next-day turnaround.",
  },
  {
    kind: "per_piece",
    id: "screen_print",
    name: "Screen Printing",
    blurb: "Bold, durable color. Best per-piece cost on larger runs.",
    option: {
      label: "Colors in the design",
      choices: [
        { value: "1", label: "1 color" },
        { value: "2", label: "2 colors" },
        { value: "3", label: "3 colors" },
        { value: "4", label: "4 colors" },
      ],
    },
    minQty: SCREEN_PRINT_MIN_QTY,
    rates: {
      "1": { standard: 400, bulk: null },
      "2": { standard: 500, bulk: null },
      "3": { standard: 600, bulk: null },
      "4": { standard: 700, bulk: null },
    },
    note:
      "Every print gets a white underbase — it keeps colors bright and stops cracking and chipping. The underbase counts as one color.",
  },
  {
    kind: "per_piece",
    id: "dtf_pressed",
    name: "DTF — pressed on your shirt",
    blurb: "We press your transfer onto garments you supply.",
    option: {
      label: "Placement",
      choices: [
        { value: "full_front", label: "Full front" },
        { value: "left_chest", label: "Left chest" },
      ],
    },
    minQty: 1,
    rates: {
      full_front: { standard: 1800, bulk: 1200 },
      left_chest: { standard: 1200, bulk: 800 },
    },
    note: "Priced for garments you supply. 25+ pieces drops to the bulk rate.",
  },
  {
    kind: "per_piece",
    id: "dtf_transfers",
    name: "DTF Transfers — 22\" gang sheets",
    blurb: "Ready-to-press transfers. Gang your designs onto one sheet.",
    option: {
      label: "Sheet size and turnaround",
      // One choice per size-and-turnaround pair, so the amount charged is
      // fixed by the option id alone.
      choices: SHEET_OPTIONS.map((o) => ({
        value: o.id,
        label: `${SHEET_WIDTH_IN}" x ${o.size.heightIn}" (${o.size.yards} yards) — ${o.turnaroundLabel}`,
      })),
    },
    minQty: 1,
    unitNoun: "sheet",
    // Sold by the sheet, so there is no quantity break — ten sheets cost ten
    // times one sheet.
    rates: Object.fromEntries(
      SHEET_OPTIONS.map((o) => [o.id, { standard: o.price, bulk: null }]),
    ),
    note: "Priced per sheet at $10 a yard, $15 for rush. Gang as many designs as you can fit.",
  },
  {
    kind: "fixed",
    id: "digitizing",
    name: "Embroidery digitizing",
    blurb: "Your artwork turned into a stitch file, made for one exact size.",
    price: DIGITIZING_PRICE,
    note: "Flat fee per design, whatever the artwork. Ready the next working day.",
  },
  {
    kind: "fixed",
    id: "banner_120x60",
    name: 'Banner — 120" x 60"',
    blurb: "Large vinyl banner.",
    price: 25000,
  },
  {
    kind: "fixed",
    id: "banner_72x24",
    name: 'Banner — 72" x 24"',
    blurb: "Vinyl banner.",
    price: 18000,
  },
  {
    kind: "fixed",
    id: "step_repeat",
    name: "Step & repeat — 10' x 8' with stand",
    blurb: "Event backdrop, includes the stand.",
    price: 40000,
  },
  {
    kind: "fixed",
    id: "foam_board",
    name: 'Foam board sign — 24" x 36"',
    blurb: "Rigid foam board sign.",
    price: 7500,
  },
  {
    kind: "fixed",
    id: "website",
    name: "Informational website",
    blurb: "A site for your brand. Online stores are quoted separately.",
    price: 75000,
  },
] as const;

/** Optional extras that can be added to any order. */
export const ADD_ONS = [
  {
    id: "art_fee",
    name: "Art fee",
    price: 2000 as Money,
    blurb:
      "If your file isn't print ready (vector for print, DST for embroidery), we'll create it for you.",
  },
  {
    id: "rush_fee",
    name: "Rush fee",
    price: 10000 as Money,
    blurb: "Same day jobs, or work done outside our normal production schedule.",
  },
] as const;

export function findProduct(id: string): Product | undefined {
  return PRODUCTS.find((p) => p.id === id);
}

export function findAddOn(id: string) {
  return ADD_ONS.find((a) => a.id === id);
}

export type PricedLine = {
  readonly name: string;
  readonly description: string;
  readonly unitAmount: Money;
  readonly quantity: number;
  /** unitAmount * quantity */
  readonly subtotal: Money;
};

export type PriceResult =
  | { readonly ok: true; readonly lines: readonly PricedLine[]; readonly total: Money }
  | { readonly ok: false; readonly error: string };

export type Selection = {
  readonly productId: string;
  /** Pieces (or sheets) for per_piece, ignored for fixed. */
  readonly quantity: number;
  readonly option?: string;
  readonly addOns?: readonly string[];
  /**
   * Prints per garment. A front-and-back DTG job is two prints, so the
   * per-piece rate applies twice. Defaults to 1; only per_piece products
   * use it.
   */
  readonly printsPerPiece?: number;
};

/**
 * The single place an order total is decided. Returns a flat error rather than
 * throwing so the route handler can turn it into a 400 the customer can act on.
 */
export function priceSelection(selection: Selection): PriceResult {
  const product = findProduct(selection.productId);
  if (!product) return { ok: false, error: "Unknown product." };

  const lines: PricedLine[] = [];

  if (product.kind === "fixed") {
    const qty = normaliseQty(selection.quantity, 1);
    if (qty === null) return { ok: false, error: "Quantity must be a whole number of at least 1." };
    lines.push({
      name: product.name,
      description: product.blurb,
      unitAmount: product.price,
      quantity: qty,
      subtotal: product.price * qty,
    });
  }

  if (product.kind === "per_piece") {
    const qty = normaliseQty(selection.quantity, product.minQty);
    if (qty === null) {
      return {
        ok: false,
        error:
          product.minQty > 1
            ? `${product.name} has a ${product.minQty}-piece minimum.`
            : "Quantity must be a whole number of at least 1.",
      };
    }
    const optionValue = selection.option ?? "";
    const rate = product.rates[optionValue];
    const choice = product.option.choices.find((c) => c.value === optionValue);
    if (!rate || !choice) {
      return { ok: false, error: `Choose a ${product.option.label.toLowerCase()}.` };
    }
    const prints = normalisePrints(selection.printsPerPiece);
    if (prints === null) return { ok: false, error: "Invalid number of prints." };

    const useBulk = rate.bulk !== null && qty >= BULK_TIER_MIN_QTY;
    const baseRate = useBulk ? (rate.bulk as Money) : rate.standard;
    // Each print location is charged as a print, so a front-and-back job
    // costs twice the per-piece rate.
    const unitAmount = baseRate * prints;
    const tier = useBulk ? ` at the ${BULK_TIER_MIN_QTY}+ rate` : "";
    const sides = prints > 1 ? `, ${prints} print locations` : "";
    const noun = product.unitNoun ?? "piece";
    lines.push({
      name: `${product.name} — ${choice.label}`,
      description: `${qty} ${noun}${qty === 1 ? "" : "s"}${tier}${sides}`,
      unitAmount,
      quantity: qty,
      subtotal: unitAmount * qty,
    });
  }

  for (const addOnId of selection.addOns ?? []) {
    const addOn = findAddOn(addOnId);
    if (!addOn) return { ok: false, error: "Unknown add-on." };
    lines.push({
      name: addOn.name,
      description: addOn.blurb,
      unitAmount: addOn.price,
      quantity: 1,
      subtotal: addOn.price,
    });
  }

  if (lines.length === 0) return { ok: false, error: "Nothing to charge." };

  const total = lines.reduce((sum, line) => sum + line.subtotal, 0);
  return { ok: true, lines, total };
}

/** Prints per garment: 1 or 2 locations. */
function normalisePrints(value: unknown): number | null {
  if (value === undefined) return 1;
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1 || n > 2) return null;
  return n;
}

/** Whole number, at or above `min`, and small enough to be a real order. */
function normaliseQty(value: unknown, min: number): number | null {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isInteger(n) || n < min || n > 100_000) return null;
  return n;
}

export function formatMoney(cents: Money): string {
  return `$${(cents / 100).toFixed(2)}`;
}
