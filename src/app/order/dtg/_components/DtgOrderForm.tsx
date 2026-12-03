"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { formatMoney, priceSelection } from "@/lib/catalog";
import { ShirtMockup } from "./ShirtMockup";
import {
  ARTWORK_ACCEPT,
  DEFAULT_PRINT_WIDTH_IN,
  DTG_PLACEMENTS,
  GARMENT_SIZES,
  MAX_PRINT_HEIGHT_IN,
  MAX_PRINT_WIDTH_IN,
  PLACEMENT_NEEDS_QUOTE,
  SHIRT_OPTIONS,
  shirtLabel,
  checkSizes,
  clampPlacement,
  describePlacement,
  fitWithinPressArea,
  sizeTotal,
  type GarmentSize,
  type Placement,
  type SizeBreakdown,
} from "@/lib/dtg";

// Vercel rejects request bodies over 4.5MB before the handler runs, so artwork
// is capped just under that — same limit the quote form uses.
const MAX_ARTWORK_BYTES = 4 * 1024 * 1024;

// Three options here have no price on the shop's sheet — supplying blanks, a
// non-front print, and pack-and-ship. Choosing one switches the form to the
// quote route rather than charging a number we invented.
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
  const [printLocation, setPrintLocation] = useState<string>("front");
  const [fulfilment, setFulfilment] = useState<string>("pickup");
  const [sizes, setSizes] = useState<SizeBreakdown>({ M: 1 });
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const [artworkFile, setArtworkFile] = useState<File | null>(null);
  const [artworkUrl, setArtworkUrl] = useState<string | null>(null);
  const [shirt, setShirt] = useState<string>(SHIRT_OPTIONS[0].value);
  const [showGrid, setShowGrid] = useState(true);
  const [placement, setPlacement] = useState<Placement>({
    xIn: (MAX_PRINT_WIDTH_IN - DEFAULT_PRINT_WIDTH_IN) / 2,
    yIn: 2,
    widthIn: DEFAULT_PRINT_WIDTH_IN,
    heightIn: DEFAULT_PRINT_WIDTH_IN,
  });
  const objectUrlRef = useRef<string | null>(null);

  useEffect(
    () => () => {
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    },
    [],
  );

  function handleArtwork(file: File | null) {
    setError("");
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    if (!file) {
      setArtworkFile(null);
      setArtworkUrl(null);
      return;
    }
    if (file.size > MAX_ARTWORK_BYTES) {
      setArtworkFile(null);
      setArtworkUrl(null);
      setError("That file is over 4MB. Please upload a smaller version.");
      return;
    }

    const url = URL.createObjectURL(file);
    objectUrlRef.current = url;
    setArtworkFile(file);
    setArtworkUrl(url);

    // Size the preview from the image's own proportions, fitted to the press.
    const img = new window.Image();
    img.onload = () => {
      const aspect = img.naturalHeight / img.naturalWidth || 1;
      const fitted = fitWithinPressArea(
        DEFAULT_PRINT_WIDTH_IN,
        DEFAULT_PRINT_WIDTH_IN * aspect,
      );
      setPlacement((current) =>
        clampPlacement({
          ...current,
          widthIn: fitted.widthIn,
          heightIn: fitted.heightIn,
          xIn: (MAX_PRINT_WIDTH_IN - fitted.widthIn) / 2,
        }),
      );
    };
    img.src = url;
  }

  function setPrintDimension(axis: "widthIn" | "heightIn", value: string) {
    const n = Number(value);
    if (!Number.isFinite(n)) return;
    setPlacement((current) => clampPlacement({ ...current, [axis]: n }));
  }

  const quantity = sizeTotal(sizes);

  const quoteReasons: string[] = [];
  if (GARMENT_CHOICES.find((g) => g.value === garment)?.quote) {
    quoteReasons.push("supplying blanks");
  }
  if (PLACEMENT_NEEDS_QUOTE.has(printLocation)) {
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

    const colorLabel = shirtLabel(shirt);

    const detail = [
      `Garment: ${GARMENT_CHOICES.find((g) => g.value === garment)?.label}`,
      `Shirt colour: ${colorLabel}`,
      `Print location: ${DTG_PLACEMENTS.find((p) => p.value === printLocation)?.label}`,
      `Artwork: ${artworkFile ? artworkFile.name : "to follow"}`,
      `Print size: ${describePlacement(placement)}`,
      `Fulfilment: ${FULFILMENT_CHOICES.find((f) => f.value === fulfilment)?.label}`,
      notes,
    ]
      .filter(Boolean)
      .join(" · ");

    setSubmitting(true);
    try {
      // Artwork goes first so the shop has the file even if checkout is
      // abandoned. It is labelled as awaiting payment until the webhook
      // confirms, and both emails carry the same reference.
      if (artworkFile) {
        const artwork = new FormData();
        artwork.append("artwork", artworkFile);
        artwork.append("details", detail);
        artwork.append("quantity", String(quantity));
        const upload = await fetch("/api/artwork", {
          method: "POST",
          body: artwork,
        });
        if (!upload.ok) {
          const data = (await upload.json().catch(() => ({}))) as {
            error?: string;
          };
          setError(
            data.error ??
              "Could not upload your artwork. Try a smaller file, or continue and email it to us.",
          );
          setSubmitting(false);
          return;
        }
      }

      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: "dtg",
          quantity,
          option: turnaround,
          sizes,
          notes: detail,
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
    <div className="dtg-builder">
      <div className="dtg-builder__preview">
        <div className="dtg-pick" role="group" aria-label="Choose your shirt">
          <span className="dtg-pick__label">1. Choose your shirt</span>
          <div className="dtg-pick__options">
            {SHIRT_OPTIONS.map((o) => (
              <button
                key={o.value}
                type="button"
                className={`dtg-pick__option${shirt === o.value ? " is-active" : ""}`}
                aria-pressed={shirt === o.value}
                onClick={() => setShirt(o.value)}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={o.src} alt="" width={72} height={72} />
                <span>{o.label}</span>
              </button>
            ))}
          </div>
        </div>

        <ShirtMockup
          artworkUrl={artworkUrl}
          placement={placement}
          onPlacementChange={setPlacement}
          shirt={shirt}
          showGrid={showGrid}
        />

        <label className="dtg-grid-toggle">
          <input
            type="checkbox"
            checked={showGrid}
            onChange={(e) => setShowGrid(e.target.checked)}
          />
          Show 1&quot; grid
        </label>
      </div>

      <form className="quote-form dtg-builder__form" onSubmit={handleSubmit}>
        <div className="quote-form__row">
          <label htmlFor="DtgArtwork">2. Upload your artwork</label>
          <input
            id="DtgArtwork"
            type="file"
            accept={ARTWORK_ACCEPT}
            onChange={(e) => handleArtwork(e.target.files?.[0] ?? null)}
          />
          <p className="quote-form__help">
            PNG with a transparent background works best. Up to 4MB.
          </p>
        </div>

        <fieldset className="dtg-print-size">
          <legend>Print size (inches)</legend>
          <div className="dtg-print-size__row">
            <label>
              <span>Width</span>
              <input
                type="number"
                min={0.5}
                max={MAX_PRINT_WIDTH_IN}
                step={0.25}
                value={placement.widthIn}
                onChange={(e) => setPrintDimension("widthIn", e.target.value)}
              />
            </label>
            <label>
              <span>Height</span>
              <input
                type="number"
                min={0.5}
                max={MAX_PRINT_HEIGHT_IN}
                step={0.25}
                value={placement.heightIn}
                onChange={(e) => setPrintDimension("heightIn", e.target.value)}
              />
            </label>
          </div>
          <p className="quote-form__help">
            Maximum print area is {MAX_PRINT_WIDTH_IN}&quot; ×{" "}
            {MAX_PRINT_HEIGHT_IN}&quot;. Drag the artwork on the shirt to
            reposition it.
          </p>
        </fieldset>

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
          <label htmlFor="DtgPrintLocation">Print location</label>
          <select
            id="DtgPrintLocation"
            value={printLocation}
            onChange={(e) => setPrintLocation(e.target.value)}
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
            placeholder="e.g. centre the print 3 inches below the collar"
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>

        {needsQuote ? (
          <div className="dtg-quote-notice">
            <p>
              <strong>This one needs a quote.</strong> We don&apos;t publish a
              price for {quoteReasons.join(", ")}, so we&apos;ll price it
              properly rather than guess.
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
                  {!sizeCheck.ok ? sizeCheck.error : ""}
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
      </form>
    </div>
  );
}
