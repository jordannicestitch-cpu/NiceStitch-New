"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { formatMoney, priceSelection } from "@/lib/catalog";
import {
  DTG_PLACEMENTS,
  GARMENT_SIZES,
  PLACEMENT_NEEDS_QUOTE,
  checkSizes,
  sizeTotal,
  type GarmentSize,
  type SizeBreakdown,
} from "@/lib/dtg";

// Mirrors the structure of a Shopify DTG product page: garment source, size,
// print location, notes and fulfilment, with a live subtotal.
//
// Three of those options have no price on the shop's price sheet — blanks, a
// back print, and pack-and-ship. Rather than invent numbers, choosing one
// switches the form to the quote route instead of charging.

const GARMENT_CHOICES = [
  { value: "own", label: "I'll provide the garments", quote: false },
  { value: "blanks", label: "I need you to supply blanks", quote: true },
] as const;

const FULFILMENT_CHOICES = [
  { value: "pickup", label: "Local pickup — 1301 S Main St", quote: false },
  { value: "ship", label: "Pack and ship to me", quote: true },
] as const;

export function DtgOrderForm() {
  const [turnaround, setTurnaround] = useState("next_day");
  const [garment, setGarment] = useState<string>("own");
  const [placement, setPlacement] = useState<string>("front");
  const [fulfilment, setFulfilment] = useState<string>("pickup");
  const [sizes, setSizes] = useState<SizeBreakdown>({ M: 1 });
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const quantity = sizeTotal(sizes);

  // Anything we can't price from the sheet sends the customer to a quote.
  const quoteReasons: string[] = [];
  if (GARMENT_CHOICES.find((g) => g.value === garment)?.quote) {
    quoteReasons.push("supplying blanks");
  }
  if (PLACEMENT_NEEDS_QUOTE.has(placement)) {
    quoteReasons.push("printing anywhere other than the front");
  }
  if (FULFILMENT_CHOICES.find((f) => f.value === fulfilment)?.quote) {
    quoteReasons.push("packing and shipping");
  }
  const needsQuote = quoteReasons.length > 0;

  const preview = useMemo(
    () => priceSelection({ productId: "dtg", quantity, option: turnaround }),
    [quantity, turnaround],
  );

  const sizeCheck = checkSizes(sizes, quantity);

  function setSize(size: GarmentSize, value: string) {
    setSizes((current) => {
      const next = { ...current };
      const n = Number(value);
      if (value === "" || n === 0) delete next[size];
      else next[size] = n;
      return next;
    });
    setError("");
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError("");

    if (!sizeCheck.ok) return setError(sizeCheck.error);
    if (!preview.ok) return setError(preview.error);

    setSubmitting(true);
    try {
      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: "dtg",
          quantity,
          option: turnaround,
          sizes,
          notes: [
            `Garment: ${GARMENT_CHOICES.find((g) => g.value === garment)?.label}`,
            `Print location: ${DTG_PLACEMENTS.find((p) => p.value === placement)?.label}`,
            `Fulfilment: ${FULFILMENT_CHOICES.find((f) => f.value === fulfilment)?.label}`,
            notes,
          ]
            .filter(Boolean)
            .join(" · "),
        }),
      });
      const data = (await response.json()) as { url?: string; error?: string };
      if (!response.ok || !data.url) {
        setError(data.error ?? "Could not start checkout. Please try again.");
        setSubmitting(false);
        return;
      }
      window.location.href = data.url;
    } catch {
      setError("Could not reach the payment service. Please try again.");
      setSubmitting(false);
    }
  }

  return (
    <form className="quote-form" onSubmit={handleSubmit}>
      <div className="quote-form__row">
        <label htmlFor="DtgGarment">Garment choice</label>
        <select
          id="DtgGarment"
          value={garment}
          onChange={(e) => setGarment(e.target.value)}
        >
          {GARMENT_CHOICES.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
        <p className="quote-form__help">
          Our published DTG price covers printing on garments you supply.
        </p>
      </div>

      <div className="quote-form__row">
        <label htmlFor="DtgTurnaround">Turnaround</label>
        <select
          id="DtgTurnaround"
          value={turnaround}
          onChange={(e) => setTurnaround(e.target.value)}
        >
          <option value="next_day">Next day — $25 each, $15 at 25+</option>
          <option value="same_day">Same day — $35 each</option>
        </select>
      </div>

      <fieldset className="dtg-sizes">
        <legend>How many of each size?</legend>
        <div className="dtg-sizes__grid">
          {GARMENT_SIZES.map((size) => (
            <label key={size} className="dtg-size">
              <span>{size}</span>
              <input
                type="number"
                min={0}
                step={1}
                value={sizes[size] ?? ""}
                placeholder="0"
                onChange={(e) => setSize(size, e.target.value)}
              />
            </label>
          ))}
        </div>
        <p className="quote-form__help">
          Total: <strong>{quantity}</strong>{" "}
          {quantity === 1 ? "piece" : "pieces"}
          {quantity >= 25 ? " — bulk rate applied" : null}
        </p>
      </fieldset>

      <div className="quote-form__row">
        <label htmlFor="DtgPlacement">Print location</label>
        <select
          id="DtgPlacement"
          value={placement}
          onChange={(e) => setPlacement(e.target.value)}
        >
          {DTG_PLACEMENTS.map((p) => (
            <option key={p.value} value={p.value}>
              {p.label}
            </option>
          ))}
        </select>
      </div>

      <div className="quote-form__row">
        <label htmlFor="DtgFulfilment">Fulfilment</label>
        <select
          id="DtgFulfilment"
          value={fulfilment}
          onChange={(e) => setFulfilment(e.target.value)}
        >
          {FULFILMENT_CHOICES.map((f) => (
            <option key={f.value} value={f.value}>
              {f.label}
            </option>
          ))}
        </select>
      </div>

      <div className="quote-form__row">
        <label htmlFor="DtgNotes">Design notes</label>
        <textarea
          id="DtgNotes"
          rows={3}
          value={notes}
          maxLength={400}
          placeholder="e.g. front print centred, 10 inches wide"
          onChange={(e) => setNotes(e.target.value)}
        />
      </div>

      {needsQuote ? (
        <div className="dtg-quote-notice">
          <p>
            <strong>This one needs a quote.</strong> We don&apos;t publish a
            price for {quoteReasons.join(", ")}, so we&apos;ll price it for you
            rather than guess.
          </p>
          <Link className="btn btn--primary" href="/quote">
            Request a quote
          </Link>
        </div>
      ) : (
        <>
          <div className="order-total" aria-live="polite">
            {sizeCheck.ok && preview.ok ? (
              <>
                <ul className="order-total__lines">
                  {preview.lines.map((line, i) => (
                    <li key={i}>
                      <span>{line.name}</span>
                      <span>{formatMoney(line.subtotal)}</span>
                    </li>
                  ))}
                </ul>
                <p className="order-total__sum">
                  <span>Total</span>
                  <span>{formatMoney(preview.total)}</span>
                </p>
              </>
            ) : (
              <p className="order-total__invalid">
                {!sizeCheck.ok
                  ? sizeCheck.error
                  : preview.ok
                    ? ""
                    : preview.error}
              </p>
            )}
          </div>

          {error ? (
            <p className="quote-form__status" data-state="error">
              {error}
            </p>
          ) : null}

          <button
            type="submit"
            className="btn btn--primary btn--large quote-form__submit"
            disabled={submitting || !sizeCheck.ok || !preview.ok}
          >
            {submitting ? "Taking you to checkout…" : "Continue to payment"}
          </button>
        </>
      )}

      <p className="quote-form__help">
        Artwork isn&apos;t uploaded here yet — we&apos;ll email you to collect
        print-ready files, or you can{" "}
        <Link href="/quote">send them now</Link>.
      </p>
    </form>
  );
}
