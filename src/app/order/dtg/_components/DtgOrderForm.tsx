"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import Link from "next/link";
import { formatMoney, priceSelection } from "@/lib/catalog";
import { ShirtMockup } from "./ShirtMockup";
import {
  ARTWORK_ACCEPT,
  DEFAULT_PRINT_WIDTH_IN,
  DTG_PRINT_LOCATIONS,
  GARMENT_SIZES,
  MAX_PRINT_HEIGHT_IN,
  MAX_PRINT_WIDTH_IN,
  SHIRT_OPTIONS,
  checkSizes,
  clampPlacement,
  describePlacement,
  fitWithinPressArea,
  printLocation,
  printsFor,
  shirtLabel,
  sidesFor,
  sizeTotal,
  type GarmentSize,
  type Placement,
  type PrintSide,
  type SizeBreakdown,
} from "@/lib/dtg";
import {
  NEXT_DAY_TURNAROUND_DAYS,
  describeReadyDate,
  describeRushWindow,
  rushWindowAt,
  shopDayKey,
} from "@/lib/rush";

// The shop clock, read through an external store so this statically served
// page doesn't hydrate with a stale answer. See lib/rush.ts.
function subscribeToShopClock(onChange: () => void): () => void {
  const id = setInterval(onChange, 30_000);
  return () => clearInterval(id);
}

function clientClockSnapshot(): string {
  return `${rushWindowAt().state}|${shopDayKey()}`;
}

function serverClockSnapshot(): string {
  return "unknown";
}

// Vercel rejects request bodies over 4.5MB before the handler runs. With two
// artwork files possible, each is capped so the pair still fits.
const MAX_ARTWORK_BYTES = 2 * 1024 * 1024;

const FULFILMENT_CHOICES = [
  { value: "pickup", label: "Local pickup — 1301 S Main St", quote: false },
  { value: "ship", label: "Pack and ship to me", quote: true },
] as const;

const DEFAULT_PLACEMENT: Placement = {
  xIn: (MAX_PRINT_WIDTH_IN - DEFAULT_PRINT_WIDTH_IN) / 2,
  yIn: 2,
  widthIn: DEFAULT_PRINT_WIDTH_IN,
  heightIn: DEFAULT_PRINT_WIDTH_IN,
};

type SideArt = {
  file: File | null;
  url: string | null;
  placement: Placement;
};

const emptySide = (): SideArt => ({
  file: null,
  url: null,
  placement: { ...DEFAULT_PLACEMENT },
});

export function DtgOrderForm() {
  const [chosenTurnaround, setChosenTurnaround] = useState("next_day");

  const clockSnapshot = useSyncExternalStore(
    subscribeToShopClock,
    clientClockSnapshot,
    serverClockSnapshot,
  );
  const shopClock = useMemo(
    () =>
      clockSnapshot === "unknown"
        ? null
        : {
            window: rushWindowAt(),
            nextDayReady: describeReadyDate(
              new Date(),
              NEXT_DAY_TURNAROUND_DAYS,
            ),
          },
    [clockSnapshot],
  );
  const rushWindow = shopClock?.window ?? null;
  // Until the browser reports the time, same day stays on offer rather than
  // flashing "unavailable" at someone who can still have it.
  const sameDayOpen = rushWindow === null || rushWindow.open;

  // Derived, not stored: if noon passes while the order is being built, it
  // falls back to next day instead of charging $35 for a slot that closed.
  const turnaround =
    chosenTurnaround === "same_day" && !sameDayOpen ? "next_day" : chosenTurnaround;
  const [location, setLocation] = useState<string>("front");
  const [fulfilment, setFulfilment] = useState<string>("pickup");
  const [sizes, setSizes] = useState<SizeBreakdown>({ M: 1 });
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const [shirt, setShirt] = useState<string>(SHIRT_OPTIONS[0].value);
  const [showGrid, setShowGrid] = useState(true);
  const [editingSide, setEditingSide] = useState<PrintSide>("front");
  const [art, setArt] = useState<Record<PrintSide, SideArt>>({
    front: emptySide(),
    back: emptySide(),
  });

  const urlsRef = useRef<string[]>([]);
  useEffect(
    () => () => {
      urlsRef.current.forEach((u) => URL.revokeObjectURL(u));
    },
    [],
  );

  const sides = sidesFor(location);
  const prints = printsFor(location);
  // Derive rather than sync in an effect: if the chosen location stops
  // including the side being edited, fall back to the first side it does.
  const activeSide: PrintSide = sides.includes(editingSide)
    ? editingSide
    : (sides[0] ?? "front");

  function handleArtwork(side: PrintSide, file: File | null) {
    setError("");
    setArt((current) => {
      const prev = current[side];
      if (prev.url) {
        URL.revokeObjectURL(prev.url);
        urlsRef.current = urlsRef.current.filter((u) => u !== prev.url);
      }
      if (!file) return { ...current, [side]: emptySide() };
      return current;
    });

    if (!file) return;
    if (file.size > MAX_ARTWORK_BYTES) {
      setError(
        `"${file.name}" is over 2MB. Please upload a smaller version — with two files the total has to stay under the upload limit.`,
      );
      return;
    }

    const url = URL.createObjectURL(file);
    urlsRef.current.push(url);
    setArt((current) => ({
      ...current,
      [side]: { file, url, placement: { ...current[side].placement } },
    }));

    const img = new window.Image();
    img.onload = () => {
      const aspect = img.naturalHeight / img.naturalWidth || 1;
      const fitted = fitWithinPressArea(
        DEFAULT_PRINT_WIDTH_IN,
        DEFAULT_PRINT_WIDTH_IN * aspect,
      );
      setArt((current) => ({
        ...current,
        [side]: {
          ...current[side],
          placement: clampPlacement({
            ...current[side].placement,
            widthIn: fitted.widthIn,
            heightIn: fitted.heightIn,
            xIn: (MAX_PRINT_WIDTH_IN - fitted.widthIn) / 2,
          }),
        },
      }));
    };
    img.src = url;
    setEditingSide(side);
  }

  function setPlacementFor(side: PrintSide, next: Placement) {
    setArt((current) => ({
      ...current,
      [side]: { ...current[side], placement: next },
    }));
  }

  function setPrintDimension(axis: "widthIn" | "heightIn", value: string) {
    const n = Number(value);
    if (!Number.isFinite(n)) return;
    setPlacementFor(
      activeSide,
      clampPlacement({ ...art[activeSide].placement, [axis]: n }),
    );
  }

  const quantity = sizeTotal(sizes);
  const needsQuote =
    FULFILMENT_CHOICES.find((f) => f.value === fulfilment)?.quote ?? false;

  const preview = useMemo(
    () =>
      priceSelection({
        productId: "dtg",
        quantity,
        option: turnaround,
        printsPerPiece: prints,
      }),
    [quantity, turnaround, prints],
  );

  const sizeCheck = checkSizes(sizes, quantity);

  // Every side being printed needs its own file.
  const missingArtwork = sides.filter((s) => !art[s].file);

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

    const detail = [
      `Garment: supplied by customer`,
      `Shirt shown in mockup: ${shirtLabel(shirt)}`,
      `Print location: ${printLocation(location).label}`,
      ...sides.map(
        (s) =>
          `${s === "front" ? "Front" : "Back"} artwork: ${
            art[s].file?.name ?? "missing"
          } — ${describePlacement(art[s].placement)}`,
      ),
      `Fulfilment: ${FULFILMENT_CHOICES.find((f) => f.value === fulfilment)?.label}`,
      notes,
    ]
      .filter(Boolean)
      .join(" · ");

    setSubmitting(true);
    try {
      const withFiles = sides.filter((s) => art[s].file);
      if (withFiles.length > 0) {
        const payload = new FormData();
        for (const side of withFiles) {
          // Field name carries the side so the shop knows which is which.
          payload.append(`artwork_${side}`, art[side].file as File);
        }
        payload.append("details", detail);
        payload.append("quantity", String(quantity));
        const upload = await fetch("/api/artwork", {
          method: "POST",
          body: payload,
        });
        if (!upload.ok) {
          const data = (await upload.json().catch(() => ({}))) as {
            error?: string;
          };
          setError(data.error ?? "Could not upload your artwork. Try again.");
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
          printsPerPiece: prints,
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
      window.location.assign(data.url);
    } catch {
      setError("Could not reach the payment service. Please try again.");
      setSubmitting(false);
    }
  }

  const current = art[activeSide];

  return (
    <div className="dtg-builder">
      <div className="dtg-builder__preview">
        <div className="dtg-pick" role="group" aria-label="Shirt shown in preview">
          <span className="dtg-pick__label">1. Shirt colour for the preview</span>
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
                <img src={o.src} alt="" width={48} height={48} />
                <span>{o.label}</span>
              </button>
            ))}
          </div>
          <p className="quote-form__help">
            For the mockup only — you supply the garments.
          </p>
        </div>

        {sides.length > 1 ? (
          <div className="dtg-side-tabs" role="tablist" aria-label="Side to position">
            {sides.map((s) => (
              <button
                key={s}
                type="button"
                role="tab"
                aria-selected={activeSide === s}
                className={`dtg-side-tab${activeSide === s ? " is-active" : ""}`}
                onClick={() => setEditingSide(s)}
              >
                {s === "front" ? "Front" : "Back"}
                {art[s].file ? " ✓" : ""}
              </button>
            ))}
          </div>
        ) : null}

        <ShirtMockup
          artworkUrl={current.url}
          placement={current.placement}
          onPlacementChange={(next) => setPlacementFor(activeSide, next)}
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
          <label htmlFor="DtgLocation">2. Print location</label>
          <select
            id="DtgLocation"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
          >
            {DTG_PRINT_LOCATIONS.map((l) => (
              <option key={l.value} value={l.value}>
                {l.label}
                {l.prints > 1 ? " — 2 prints per shirt" : ""}
              </option>
            ))}
          </select>
          {prints > 1 ? (
            <p className="quote-form__help">
              Two print locations means two prints per garment, so the
              per-piece rate applies twice.
            </p>
          ) : null}
        </div>

        {sides.map((side) => (
          <div className="quote-form__row" key={side}>
            <label htmlFor={`DtgArtwork-${side}`}>
              3. Upload {side === "front" ? "front" : "back"} artwork
            </label>
            <input
              id={`DtgArtwork-${side}`}
              type="file"
              accept={ARTWORK_ACCEPT}
              onChange={(e) =>
                handleArtwork(side, e.target.files?.[0] ?? null)
              }
            />
            <p className="quote-form__help">
              {art[side].file
                ? `${art[side].file?.name} — click the ${side} tab above to position it.`
                : "PNG with a transparent background works best. Up to 2MB."}
            </p>
          </div>
        ))}

        <fieldset className="dtg-print-size">
          <legend>
            Print size for the {activeSide} (inches)
          </legend>
          <div className="dtg-print-size__row">
            <label>
              <span>Width</span>
              <input
                type="number"
                min={0.5}
                max={MAX_PRINT_WIDTH_IN}
                step={0.25}
                value={current.placement.widthIn}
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
                value={current.placement.heightIn}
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
          <label htmlFor="DtgTurnaround">4. Turnaround</label>
          <select
            id="DtgTurnaround"
            value={turnaround}
            onChange={(e) => setChosenTurnaround(e.target.value)}
          >
            <option value="next_day">Next day — $25 per print, $15 at 25+</option>
            <option value="same_day" disabled={!sameDayOpen}>
              Same day — $35 per print
              {sameDayOpen ? "" : " (closed for today)"}
            </option>
          </select>
          <p className="quote-form__help">
            {shopClock && turnaround === "next_day" ? (
              <>
                Ordered now, ready{" "}
                <strong>{shopClock.nextDayReady}</strong>. We work weekdays,
                and anything in after 6pm starts the next morning.{" "}
              </>
            ) : null}
            {rushWindow && !rushWindow.open ? (
              <strong>{describeRushWindow(rushWindow)}</strong>
            ) : (
              "Same day is weekdays only, for orders in before 12 noon."
            )}
          </p>
        </div>

        <fieldset className="dtg-sizes">
          <legend>5. Sizes of the garments you&apos;re bringing</legend>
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
            We don&apos;t stock blanks yet, so you supply the garments — tell
            us what sizes to expect. Total: <strong>{quantity}</strong>{" "}
            {quantity === 1 ? "piece" : "pieces"}
            {quantity >= 25 ? " — bulk rate applied" : null}
          </p>
        </fieldset>

        <div className="quote-form__row">
          <label htmlFor="DtgFulfilment">6. Fulfilment</label>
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
            placeholder="e.g. centre the front print 3 inches below the collar"
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>

        {needsQuote ? (
          <div className="dtg-quote-notice">
            <p>
              <strong>This one needs a quote.</strong> We don&apos;t publish a
              shipping price, so we&apos;ll work it out with you rather than
              guess.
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

            {missingArtwork.length > 0 ? (
              <p className="quote-form__help">
                Upload {missingArtwork.join(" and ")} artwork to continue.
              </p>
            ) : null}

            {error ? (
              <p className="quote-form__status" data-state="error">
                {error}
              </p>
            ) : null}

            <button
              type="submit"
              className="btn btn--primary btn--large quote-form__submit"
              disabled={
                submitting ||
                !sizeCheck.ok ||
                !preview.ok ||
                missingArtwork.length > 0
              }
            >
              {submitting ? "Taking you to checkout…" : "Continue to payment"}
            </button>
          </>
        )}
      </form>
    </div>
  );
}
