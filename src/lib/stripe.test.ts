import { afterEach, describe, expect, it } from "vitest";
import { stripeConfigured, stripeIsLiveMode, stripeKeyState } from "./stripe";

const original = process.env.STRIPE_SECRET_KEY;
afterEach(() => {
  if (original === undefined) delete process.env.STRIPE_SECRET_KEY;
  else process.env.STRIPE_SECRET_KEY = original;
});

function withKey(value: string | undefined) {
  if (value === undefined) delete process.env.STRIPE_SECRET_KEY;
  else process.env.STRIPE_SECRET_KEY = value;
}

describe("reading the Stripe key", () => {
  it("reports a live key", () => {
    withKey("sk_live_abc123");
    expect(stripeKeyState()).toBe("live");
    expect(stripeIsLiveMode()).toBe(true);
    expect(stripeConfigured()).toBe(true);
  });

  it("reports a test key", () => {
    withKey("sk_test_abc123");
    expect(stripeKeyState()).toBe("test");
    expect(stripeIsLiveMode()).toBe(false);
    expect(stripeConfigured()).toBe(true);
  });

  it("accepts restricted keys", () => {
    withKey("rk_live_abc123");
    expect(stripeKeyState()).toBe("live");
  });

  it("reports a missing key", () => {
    withKey(undefined);
    expect(stripeKeyState()).toBe("missing");
    expect(stripeConfigured()).toBe(false);
  });

  it("treats whitespace as missing", () => {
    withKey("   ");
    expect(stripeKeyState()).toBe("missing");
  });

  // The bug this was written for: a webhook signing secret in the key slot.
  it("calls a webhook secret malformed rather than test mode", () => {
    withKey("whsec_Yo1234567890abcdef");
    expect(stripeKeyState()).toBe("malformed");
    expect(stripeIsLiveMode()).toBe(false);
    // Crucially NOT configured — the page must not claim payments work.
    expect(stripeConfigured()).toBe(false);
  });

  it("calls a publishable key malformed too", () => {
    withKey("pk_live_abc123");
    expect(stripeKeyState()).toBe("malformed");
    expect(stripeConfigured()).toBe(false);
  });
});
