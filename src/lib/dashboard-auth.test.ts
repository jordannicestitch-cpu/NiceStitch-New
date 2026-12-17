import { describe, expect, it } from "vitest";
import {
  SESSION_TTL_SECONDS,
  createSession,
  timingSafeEqual,
  verifySession,
} from "./dashboard-auth";

const SECRET = "a-sufficiently-long-password";

describe("constant-time comparison", () => {
  it("matches identical strings", () => {
    expect(timingSafeEqual("abc123", "abc123")).toBe(true);
  });

  it("rejects different strings of equal length", () => {
    expect(timingSafeEqual("abc123", "abc124")).toBe(false);
  });

  it("rejects different lengths", () => {
    expect(timingSafeEqual("abc", "abcd")).toBe(false);
  });

  it("rejects an empty string against a real one", () => {
    expect(timingSafeEqual("", "abc")).toBe(false);
  });
});

describe("dashboard sessions", () => {
  it("accepts a session it just issued", async () => {
    const cookie = await createSession(SECRET);
    expect(await verifySession(cookie, SECRET)).toBe(true);
  });

  it("rejects a session signed with a different password", async () => {
    const cookie = await createSession(SECRET);
    expect(await verifySession(cookie, "a-different-password")).toBe(false);
  });

  it("rejects a session whose expiry has been tampered with", async () => {
    const cookie = await createSession(SECRET);
    const [, signature] = cookie.split(".");
    const forged = `${Math.floor(Date.now() / 1000) + 999_999}.${signature}`;
    expect(await verifySession(forged, SECRET)).toBe(false);
  });

  it("rejects a session past its expiry", async () => {
    const now = Date.now();
    const cookie = await createSession(SECRET, now);
    const later = now + (SESSION_TTL_SECONDS + 60) * 1000;
    expect(await verifySession(cookie, SECRET, later)).toBe(false);
  });

  it("still accepts a session just before expiry", async () => {
    const now = Date.now();
    const cookie = await createSession(SECRET, now);
    const later = now + (SESSION_TTL_SECONDS - 60) * 1000;
    expect(await verifySession(cookie, SECRET, later)).toBe(true);
  });

  it("rejects junk, empty and missing cookies", async () => {
    for (const value of [undefined, "", "junk", "no-dot", "...", "abc.def"]) {
      expect(await verifySession(value, SECRET)).toBe(false);
    }
  });

  it("rejects everything when no password is set", async () => {
    const cookie = await createSession(SECRET);
    expect(await verifySession(cookie, "")).toBe(false);
  });
});
