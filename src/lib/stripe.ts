import Stripe from "stripe";

/**
 * Lazily constructed so the module can be imported during a build that has no
 * Stripe key configured. Throws only when a request actually needs Stripe.
 */
let client: Stripe | null = null;

export function getStripe(): Stripe {
  if (client) return client;

  const key = process.env.STRIPE_SECRET_KEY?.trim();
  if (!key) {
    throw new Error("STRIPE_SECRET_KEY is not set.");
  }
  client = new Stripe(key);
  return client;
}

/**
 * What state the Stripe configuration is actually in.
 *
 * "malformed" exists because of a real failure: the webhook signing secret
 * (`whsec_...`) was pasted into STRIPE_SECRET_KEY. Every checkout 401'd, but
 * the old check only asked "does it start with sk_live_", so the site decided
 * it was in test mode and told customers "no real payment is taken" — a
 * reassuring message in front of a dead button. A key that is present but
 * cannot possibly work is now its own state, and says so.
 */
export type StripeKeyState = "missing" | "malformed" | "test" | "live";

export function stripeKeyState(): StripeKeyState {
  const key = process.env.STRIPE_SECRET_KEY?.trim();
  if (!key) return "missing";
  if (key.startsWith("sk_live_") || key.startsWith("rk_live_")) return "live";
  if (key.startsWith("sk_test_") || key.startsWith("rk_test_")) return "test";
  return "malformed";
}

/** True when the shop is wired up to take payments at all. */
export function stripeConfigured(): boolean {
  const state = stripeKeyState();
  return state === "test" || state === "live";
}

/**
 * Live keys start `sk_live_`, test keys `sk_test_`. Surfaced in the UI so the
 * shop can tell at a glance whether real cards are being charged.
 */
export function stripeIsLiveMode(): boolean {
  return stripeKeyState() === "live";
}
