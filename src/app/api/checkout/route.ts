import { NextResponse } from "next/server";
import { formatMoney, priceSelection, type Selection } from "@/lib/catalog";
import { getStripe, stripeConfigured, stripeKeyState } from "@/lib/stripe";
import { siteConfig } from "@/lib/site-config";
import {
  GARMENT_SIZES,
  checkSizes,
  describeSizes,
  type SizeBreakdown,
} from "@/lib/dtg";
import { describeRushWindow, isSameDayOption, rushWindowAt } from "@/lib/rush";

type Body = {
  productId?: unknown;
  quantity?: unknown;
  option?: unknown;
  addOns?: unknown;
  notes?: unknown;
  /** Per-size counts, only sent by the DTG page. */
  sizes?: unknown;
  /** 1 or 2 print locations, only sent by the DTG page. */
  printsPerPiece?: unknown;
};

/** Keeps only known sizes with sane numbers — anything else is dropped. */
function readSizes(value: unknown): SizeBreakdown | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const input = value as Record<string, unknown>;
  const sizes: SizeBreakdown = {};
  let sawAny = false;
  for (const size of GARMENT_SIZES) {
    const raw = input[size];
    if (raw === undefined || raw === "" || raw === null) continue;
    const n = Number(raw);
    if (!Number.isFinite(n)) return null;
    sizes[size] = n;
    sawAny = true;
  }
  return sawAny ? sizes : null;
}

function badRequest(error: string) {
  return NextResponse.json({ error }, { status: 400 });
}

export async function POST(request: Request) {
  if (!stripeConfigured()) {
    // Name the actual state: "not set" sent us looking for a missing variable
    // when the variable was present and holding a webhook signing secret.
    console.error(
      `Checkout attempted but the Stripe key is ${stripeKeyState()}. ` +
        "STRIPE_SECRET_KEY must start with sk_live_ or sk_test_.",
    );
    return NextResponse.json(
      { error: "Online payment isn't switched on yet. Please request a quote instead." },
      { status: 503 },
    );
  }

  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return badRequest("Could not read the order.");
  }

  // Only selections cross the wire. Prices are computed here, never accepted.
  const selection: Selection = {
    productId: String(body.productId ?? ""),
    quantity: Number(body.quantity),
    option: body.option === undefined ? undefined : String(body.option),
    addOns: Array.isArray(body.addOns) ? body.addOns.map(String) : [],
    printsPerPiece:
      body.printsPerPiece === undefined ? undefined : Number(body.printsPerPiece),
  };

  const priced = priceSelection(selection);
  if (!priced.ok) return badRequest(priced.error);

  // Same-day work — DTF rush and DTG same-day alike — can only be sold while
  // the shop can still keep the promise. Checked here and not only in the
  // browser: the pages are statically served and their copy of the clock
  // could be hours stale, and a request can be made directly. Taking the
  // premium at midnight on a Sunday would be charging more for something
  // undeliverable.
  if (isSameDayOption(selection.option)) {
    const window = rushWindowAt();
    if (!window.open) {
      return badRequest(
        `${describeRushWindow(window)} Please choose the standard turnaround.`,
      );
    }
  }

  // A size breakdown has to agree with the quantity being charged, or the shop
  // gets told to print a different number of shirts than the customer paid for.
  const sizes = readSizes(body.sizes);
  if (sizes) {
    const check = checkSizes(sizes, selection.quantity);
    if (!check.ok) return badRequest(check.error);
  }

  const notes = typeof body.notes === "string" ? body.notes.slice(0, 500) : "";

  const origin =
    process.env.ALLOWED_ORIGIN?.trim() || siteConfig.url || new URL(request.url).origin;

  try {
    const session = await getStripe().checkout.sessions.create({
      mode: "payment",
      line_items: priced.lines.map((line) => ({
        quantity: line.quantity,
        price_data: {
          currency: "usd",
          unit_amount: line.unitAmount,
          product_data: {
            name: line.name,
            description: line.description,
          },
        },
      })),
      // Stripe collects the email; the shop needs a phone to chase artwork.
      phone_number_collection: { enabled: true },
      success_url: `${origin}/order/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/order?cancelled=1`,
      // Echoed back on the webhook so the shop email can describe the job
      // without re-deriving it from line items.
      metadata: {
        productId: selection.productId,
        quantity: String(selection.quantity),
        option: selection.option ?? "",
        addOns: (selection.addOns ?? []).join(",") || "none",
        printLocations: String(selection.printsPerPiece ?? 1),
        notes,
        sizes: sizes ? describeSizes(sizes) : "",
        computedTotal: formatMoney(priced.total),
      },
    });

    if (!session.url) {
      console.error("Stripe session created without a URL", session.id);
      return NextResponse.json({ error: "Could not start checkout." }, { status: 502 });
    }

    return NextResponse.json({ url: session.url });
  } catch (error) {
    console.error("Failed to create Stripe Checkout session", error);
    return NextResponse.json({ error: "Could not start checkout." }, { status: 502 });
  }
}
