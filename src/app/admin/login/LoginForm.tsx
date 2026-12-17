"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";

export function LoginForm() {
  const searchParams = useSearchParams();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const response = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as {
          error?: string;
        };
        setError(data.error ?? "Could not sign in.");
        setSubmitting(false);
        return;
      }
      // Only ever follow an internal path, so a crafted ?next= can't be used
      // to bounce a signed-in member of staff off to another site.
      const next = searchParams.get("next");
      const safeNext =
        next && next.startsWith("/") && !next.startsWith("//")
          ? next
          : "/admin/orders";
      window.location.assign(safeNext);
    } catch {
      setError("Could not reach the server.");
      setSubmitting(false);
    }
  }

  return (
    <form className="quote-form" onSubmit={handleSubmit}>
      <div className="quote-form__row">
        <label htmlFor="AdminPassword">Shop password</label>
        <input
          id="AdminPassword"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
      </div>

      {error ? (
        <p className="quote-form__status" data-state="error">
          {error}
        </p>
      ) : null}

      <button
        type="submit"
        className="btn btn--primary btn--large quote-form__submit"
        disabled={submitting || password.length === 0}
      >
        {submitting ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
