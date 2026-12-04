"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import Link from "next/link";
import { formatMoney } from "@/lib/catalog";
import {
  DIGITIZING_PRICE,
  DIGITIZING_TURNAROUND_DAYS,
  MAX_DIMENSION_IN,
  MIN_DIMENSION_IN,
  checkDimensions,
  describeDimensions,
} from "@/lib/digitizing";
import { describeReadyDate, shopDayKey } from "@/lib/rush";

// Vercel rejects request bodies over 4.5MB before the handler runs.
const MAX_FILE_BYTES = 3 * 1024 * 1024;

const ACCEPT = ".png,.jpg,.jpeg,.svg,.pdf,.ai,.eps,image/png,image/jpeg,image/svg+xml,application/pdf";

// The ready date is read through an external store so this statically served
// page doesn't hydrate with a stale answer. See lib/rush.ts.
function subscribeToShopClock(onChange: () => void): () => void {
  const id = setInterval(onChange, 30_000);
  return () => clearInterval(id);
}

function clientDaySnapshot(): string {
  return shopDayKey();
}

function serverDaySnapshot(): string {
  return "unknown";
}

export function DigitizingForm() {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [widthIn, setWidthIn] = useState("3.5");
  const [heightIn, setHeightIn] = useState("2");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const urlRef = useRef<string | null>(null);
  useEffect(
    () => () => {
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    },
    [],
  );

  const daySnapshot = useSyncExternalStore(
    subscribeToShopClock,
    clientDaySnapshot,
    serverDaySnapshot,
  );
  const readyOn = useMemo(
    () =>
      daySnapshot === "unknown"
        ? null
        : describeReadyDate(new Date(), DIGITIZING_TURNAROUND_DAYS),
    [daySnapshot],
  );

  const width = Number(widthIn);
  const height = Number(heightIn);
  const dimensions = checkDimensions(width, height);
  // One design per order: each needs its own artwork AND its own size, so a
  // quantity field would take payment for designs the shop never receives.
  const subtotal = DIGITIZING_PRICE;

  function pickFile(list: FileList | null) {
    setError("");
    const next = list?.[0] ?? null;
    if (!next) return;
    if (next.size > MAX_FILE_BYTES) {
      setError(`"${next.name}" is over 3MB. Please upload a smaller file.`);
      return;
    }
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    const url = next.type.startsWith("image/")
      ? URL.createObjectURL(next)
      : null;
    urlRef.current = url;
    setFile(next);
    setPreviewUrl(url);
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError("");

    if (!file) {
      setError("Upload the artwork you want digitized.");
      return;
    }
    if (!dimensions.ok) {
      setError(dimensions.error);
      return;
    }

    const detail = [
      "Embroidery digitizing",
      `Stitch out at ${describeDimensions(width, height)}`,
      readyOn ? `Quoted ready ${readyOn}` : "",
      notes ? `Notes: ${notes}` : "",
    ]
      .filter(Boolean)
      .join(" · ");

    setSubmitting(true);
    try {
      const payload = new FormData();
      payload.append("artwork_digitizing", file);
      payload.append("details", detail.slice(0, 1000));
      payload.append("quantity", "1 design");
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

      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: "digitizing",
          quantity: 1,
          notes: detail.slice(0, 500),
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

  return (
    <form className="quote-form digitizing-form" onSubmit={handleSubmit}>
      <div className="quote-form__row">
        <label htmlFor="DigiArtwork">1. Upload your artwork</label>
        <input
          id="DigiArtwork"
          type="file"
          accept={ACCEPT}
          onChange={(e) => {
            pickFile(e.target.files);
            e.target.value = "";
          }}
        />
        <p className="quote-form__help">
          PNG, JPG, SVG, PDF, AI or EPS, up to 3MB. The cleaner the artwork,
          the better the stitch file — a vector or a high-resolution image
          beats a screenshot.
        </p>
      </div>

      {file ? (
        <div className="digitizing-file">
          {previewUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={previewUrl} alt="" className="digitizing-file__thumb" />
          ) : (
            <span className="digitizing-file__badge">
              {file.name.split(".").pop()?.toUpperCase() ?? "FILE"}
            </span>
          )}
          <div>
            <span className="digitizing-file__name">{file.name}</span>
            <span className="digitizing-file__size">
              {(file.size / 1024).toFixed(0)} KB
            </span>
          </div>
        </div>
      ) : null}

      <fieldset className="dtg-print-size">
        <legend>2. Size it should stitch out at</legend>
        <div className="dtg-print-size__row">
          <label>
            <span>Width (in)</span>
            <input
              type="number"
              min={MIN_DIMENSION_IN}
              max={MAX_DIMENSION_IN}
              step={0.25}
              value={widthIn}
              onChange={(e) => setWidthIn(e.target.value)}
            />
          </label>
          <label>
            <span>Height (in)</span>
            <input
              type="number"
              min={MIN_DIMENSION_IN}
              max={MAX_DIMENSION_IN}
              step={0.25}
              value={heightIn}
              onChange={(e) => setHeightIn(e.target.value)}
            />
          </label>
        </div>
        <p className="quote-form__help">
          A stitch file is made for one exact size and can&apos;t be scaled
          afterwards, so tell us the size you&apos;ll actually sew. A left
          chest is usually around 3.5&quot; wide.
        </p>
        {!dimensions.ok ? (
          <p className="quote-form__status" data-state="error">
            {dimensions.error}
          </p>
        ) : null}
      </fieldset>

      <div className="quote-form__row">
        <label htmlFor="DigiNotes">Anything we should know?</label>
        <textarea
          id="DigiNotes"
          rows={3}
          value={notes}
          maxLength={300}
          placeholder="Thread colours, fabric it's going on, or a format other than DST (PES, EXP, JEF). Got more than one logo? Order each separately so we can size them individually."
          onChange={(e) => setNotes(e.target.value)}
        />
      </div>

      <div className="order-total" aria-live="polite">
        <ul className="order-total__lines">
          <li>
            <span>Digitizing — one design</span>
            <span>{formatMoney(subtotal)}</span>
          </li>
        </ul>
        <p className="order-total__sum">
          <span>Total</span>
          <span>{formatMoney(subtotal)}</span>
        </p>
        {readyOn ? (
          <p className="order-total__note">
            One working day — ordered now, ready <strong>{readyOn}</strong>.
          </p>
        ) : null}
      </div>

      {error ? (
        <p className="quote-form__status" data-state="error">
          {error}
        </p>
      ) : null}

      <p className="quote-form__help">
        By ordering you confirm you own this artwork or have permission to use
        it. See our <Link href="/terms">terms</Link>.
      </p>

      <button
        type="submit"
        className="btn btn--primary btn--large quote-form__submit"
        disabled={submitting || !file || !dimensions.ok}
      >
        {submitting
          ? "Taking you to checkout…"
          : `Continue to payment — ${formatMoney(subtotal)}`}
      </button>
    </form>
  );
}
