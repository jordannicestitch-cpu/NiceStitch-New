// Session handling for the orders dashboard.
//
// The dashboard lists customer names, emails, phone numbers and what they
// bought, so it must never be reachable without the password. One shared
// password for the shop rather than per-person accounts: a print shop team is
// a handful of people, and user accounts would be a database and a password
// reset flow for no real gain. Changing the password signs everyone out,
// which is the behaviour you want when someone leaves.

export const SESSION_COOKIE = "bt_dash";

/** How long a sign-in lasts. Short enough that a left-open laptop expires. */
export const SESSION_TTL_SECONDS = 12 * 60 * 60;

const encoder = new TextEncoder();

/**
 * Compare without leaking position of the first difference through timing.
 * Length is compared first and that difference IS observable, which is fine —
 * password length is not the secret.
 */
export function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function toBase64Url(bytes: ArrayBuffer): string {
  const binary = String.fromCharCode(...new Uint8Array(bytes));
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/**
 * HMAC keyed by the password itself, so there is no second secret to manage
 * and rotating the password invalidates every existing session.
 */
async function sign(value: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(value));
  return toBase64Url(signature);
}

/** Cookie value for a session that expires `ttl` seconds from `now`. */
export async function createSession(
  secret: string,
  now: number = Date.now(),
  ttlSeconds: number = SESSION_TTL_SECONDS,
): Promise<string> {
  const expiresAt = Math.floor(now / 1000) + ttlSeconds;
  const payload = String(expiresAt);
  return `${payload}.${await sign(payload, secret)}`;
}

/** True only for a cookie this secret signed, that has not expired. */
export async function verifySession(
  cookieValue: string | undefined,
  secret: string,
  now: number = Date.now(),
): Promise<boolean> {
  if (!cookieValue || !secret) return false;
  const separator = cookieValue.lastIndexOf(".");
  if (separator <= 0) return false;

  const payload = cookieValue.slice(0, separator);
  const signature = cookieValue.slice(separator + 1);
  if (!/^\d+$/.test(payload)) return false;

  const expected = await sign(payload, secret);
  if (!timingSafeEqual(signature, expected)) return false;

  return Number(payload) * 1000 > now;
}

/** Whether the dashboard is usable at all. */
export function dashboardConfigured(): boolean {
  const password = process.env.DASHBOARD_PASSWORD?.trim();
  // A trivially guessable password on a page of customer data is worse than
  // no dashboard, so short ones are treated as not configured.
  return Boolean(password && password.length >= 12);
}
