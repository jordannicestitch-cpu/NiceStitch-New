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
  DEFAULT_MARGIN_IN,
  LARGEST_SHEET,
  DEFAULT_TURNAROUND,
  SHEET_SIZES,
  SHEET_WIDTH_IN,
  SMALLEST_SHEET,
  TURNAROUNDS,
  autoNest,
  dpiBand,
  dpiFor,
  heightOf,
  priceFor,
  priceSheets,
  sheetOptionId,
  sheetSizeById,
  smallestSheetFor,
  type Placement,
  type SheetSizeId,
  type TurnaroundId,
} from "@/lib/gangsheet";
import {
  STANDARD_TURNAROUND_DAYS,
  describeReadyDate,
  describeRushWindow,
  rushWindowAt,
  shopDayKey,
} from "@/lib/rush";

// Each file is capped so a full sheet of designs still fits inside Vercel's
// 4.5MB request limit when the artwork is emailed to the shop.
const MAX_FILE_BYTES = 1.5 * 1024 * 1024;
const MAX_TOTAL_BYTES = 4 * 1024 * 1024;
const MAX_FILES = 20;
const MAX_SHEETS = 25;
const DEFAULT_WIDTH_IN = 4;
const MIN_WIDTH_IN = 0.25;
const MAX_QTY = 50;

// The shop clock, read through an external store so a statically served page
// doesn't hydrate with a stale answer. The snapshot is a plain string, which
// React can compare between renders; "unknown" is what the server renders.
type RushSnapshot = string;

function subscribeToShopClock(onChange: () => void): () => void {
  const id = setInterval(onChange, 30_000);
  return () => clearInterval(id);
}

function clientRushSnapshot(): RushSnapshot {
  return `${rushWindowAt().state}|${shopDayKey()}`;
}

function serverRushSnapshot(): RushSnapshot {
  return "unknown";
}

type Upload = {
  id: string;
  file: File;
  url: string;
  naturalW: number;
  naturalH: number;
  widthIn: number;
  heightIn: number;
  qty: number;
};

export function GangSheetBuilder() {
  const [uploads, setUploads] = useState<Upload[]>([]);
  // null = use the auto-nested layout. Set once the customer drags a piece,
  // so their arrangement isn't thrown away on the next re-render.
  const [manual, setManual] = useState<readonly Placement[] | null>(null);
  const [sizeId, setSizeId] = useState<SheetSizeId>(SMALLEST_SHEET.id);
  const [chosenTurnaround, setChosenTurnaround] =
    useState<TurnaroundId>(DEFAULT_TURNAROUND);

  const rushSnapshot = useSyncExternalStore(
    subscribeToShopClock,
    clientRushSnapshot,
    serverRushSnapshot,
  );
  const shopClock = useMemo(
    () =>
      rushSnapshot === "unknown"
        ? null
        : { window: rushWindowAt(), ready: describeReadyDate() },
    [rushSnapshot],
  );
  const rushWindow = shopClock?.window ?? null;
  // Until the browser has told us the time, rush stays on offer rather than
  // flashing "unavailable" at someone who can actually have it.
  const rushOpen = rushWindow === null || rushWindow.open;

  // Derived, not stored: if noon passes while the sheet is being built, the
  // order silently falls back to standard instead of charging the rush
  // premium for a slot that has closed.
  const turnaround: TurnaroundId =
    chosenTurnaround === "rush" && !rushOpen ? "standard" : chosenTurnaround;
  const [sheets, setSheets] = useState(1);
  const [marginIn, setMarginIn] = useState(DEFAULT_MARGIN_IN);
  const [rightsOk, setRightsOk] = useState(false);
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const urlsRef = useRef<string[]>([]);
  useEffect(
    () => () => urlsRef.current.forEach((u) => URL.revokeObjectURL(u)),
    [],
  );

  const size = sheetSizeById(sizeId) ?? SMALLEST_SHEET;

  const nested = useMemo(
    () =>
      autoNest(
        uploads.map((u) => ({
          id: u.id,
          widthIn: u.widthIn,
          heightIn: u.heightIn,
          qty: u.qty,
        })),
        marginIn,
      ),
    [uploads, marginIn],
  );

  const placements = manual ?? nested.placements;
  const usedHeightIn = heightOf(placements, marginIn);
  const price = priceSheets(size, turnaround, sheets);
  const tooWide = nested.tooWide;

  const remainingIn = Math.max(0, size.heightIn - usedHeightIn);
  const overflows = usedHeightIn > size.heightIn;
  // The smallest sheet this arrangement would fit on, if the chosen one is
  // too short. null means it won't fit even the longest sheet we sell.
  const neededSize = overflows ? smallestSheetFor(usedHeightIn) : null;
  const tooLongForAnySheet = overflows && neededSize === null;

  async function addFiles(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;
    setError("");
    const incoming = Array.from(fileList);

    if (uploads.length + incoming.length > MAX_FILES) {
      setError(`Up to ${MAX_FILES} designs per sheet.`);
      return;
    }

    const next: Upload[] = [];
    for (const file of incoming) {
      if (file.size > MAX_FILE_BYTES) {
        setError(`"${file.name}" is over 1.5MB. Please upload a smaller PNG.`);
        continue;
      }
      const url = URL.createObjectURL(file);
      urlsRef.current.push(url);
      const dims = await readDimensions(url);
      const aspect = dims.h / dims.w || 1;
      next.push({
        id: crypto.randomUUID(),
        file,
        url,
        naturalW: dims.w,
        naturalH: dims.h,
        widthIn: DEFAULT_WIDTH_IN,
        heightIn: round2(DEFAULT_WIDTH_IN * aspect),
        qty: 1,
      });
    }
    if (next.length > 0) {
      setUploads((cur) => [...cur, ...next]);
      setManual(null); // re-nest to make room
    }
  }

  function updateUpload(id: string, patch: Partial<Upload>) {
    setUploads((cur) =>
      cur.map((u) => {
        if (u.id !== id) return u;
        const merged = { ...u, ...patch };
        // Width drives height, so the artwork can never be distorted.
        if (patch.widthIn !== undefined) {
          const aspect = u.naturalH / u.naturalW || 1;
          merged.widthIn = clamp(patch.widthIn, MIN_WIDTH_IN, SHEET_WIDTH_IN);
          merged.heightIn = round2(merged.widthIn * aspect);
        }
        return merged;
      }),
    );
    setManual(null);
  }

  /**
   * Quantity steps off the *current* state rather than the value captured at
   * render, so holding down + doesn't drop steps when several land in one tick.
   */
  function stepQty(id: string, delta: number) {
    setUploads((cur) =>
      cur.map((u) =>
        u.id === id ? { ...u, qty: clamp(u.qty + delta, 1, MAX_QTY) } : u,
      ),
    );
    setManual(null);
  }

  function removeUpload(id: string) {
    setUploads((cur) => {
      const found = cur.find((u) => u.id === id);
      if (found) URL.revokeObjectURL(found.url);
      return cur.filter((u) => u.id !== id);
    });
    setManual(null);
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError("");

    if (uploads.length === 0) {
      setError("Upload at least one design.");
      return;
    }
    if (tooWide.length > 0) {
      setError(`Some artwork is wider than the ${SHEET_WIDTH_IN}" sheet.`);
      return;
    }
    if (overflows) {
      setError(
        neededSize
          ? `Your designs need the ${neededSize.yards}-yard sheet. Pick it above, or make something smaller.`
          : `Your designs are longer than our ${LARGEST_SHEET.yards}-yard sheet. Please split them across two orders.`,
      );
      return;
    }
    if (!rightsOk) {
      setError("Please confirm you have the rights to this artwork.");
      return;
    }
    const totalBytes = uploads.reduce((sum, u) => sum + u.file.size, 0);
    if (totalBytes > MAX_TOTAL_BYTES) {
      setError(
        "Those files come to over 4MB together. Please upload smaller versions, or split the order.",
      );
      return;
    }

    const layout = placements
      .map((p) => {
        const name = uploads.find((u) => u.id === p.id)?.file.name ?? "design";
        return `${name} #${p.copy + 1} ${p.widthIn}x${p.heightIn}" at ${p.xIn},${p.yIn}"`;
      })
      .join("; ");

    const detail = [
      `DTF gang sheet — ${SHEET_WIDTH_IN}" x ${size.heightIn}" (${size.yards} yards)`,
      `${sheets} sheet${sheets === 1 ? "" : "s"} at ${formatMoney(price.unit)} each (${turnaround === "rush" ? "rush" : "standard"})`,
      `${placements.length} piece${placements.length === 1 ? "" : "s"} from ${uploads.length} design${uploads.length === 1 ? "" : "s"}`,
      `Artwork uses ${Math.ceil(usedHeightIn)}" of the ${size.heightIn}" sheet`,
      `Gap between designs: ${marginIn}"`,
      manual ? "Layout: arranged by customer" : "Layout: auto-nested",
      layout,
      notes ? `Notes: ${notes}` : "",
    ]
      .filter(Boolean)
      .join(" · ");

    setSubmitting(true);
    try {
      const payload = new FormData();
      uploads.forEach((u, i) => payload.append(`artwork_${i + 1}`, u.file));
      payload.append("details", detail.slice(0, 1000));
      payload.append("quantity", `${sheets} x ${size.yards}yd sheet`);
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

      // The server recomputes the amount from the size and sheet count.
      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: "dtf_transfers",
          option: sheetOptionId(size.id, turnaround),
          quantity: sheets,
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

  // Always draw the whole sheet the customer is buying, so the space they
  // still have to play with is visible.
  const sheetHeight = Math.max(size.heightIn, usedHeightIn);

  return (
    <div className="gang">
      <div className="gang__canvas-col">
        <div className="gang__canvas-head">
          <span>
            <strong>
              {SHEET_WIDTH_IN}&quot; × {size.heightIn}&quot;
            </strong>{" "}
            ({size.yards} yards)
          </span>
          <button
            type="button"
            className="btn btn--ghost gang__nest"
            onClick={() => setManual(null)}
            disabled={uploads.length === 0 || manual === null}
          >
            Auto-nest
          </button>
        </div>

        <div className="gang__canvas-scroll">
          <GangCanvas
            uploads={uploads}
            placements={placements}
            sheetHeight={sheetHeight}
            sheetLimitIn={size.heightIn}
            marginIn={marginIn}
            onMove={setManual}
          />
        </div>

        {uploads.length > 0 ? (
          <div className="gang__fill">
            <div
              className="gang__fill-bar"
              role="img"
              aria-label={`${Math.round((Math.min(usedHeightIn, size.heightIn) / size.heightIn) * 100)} percent of the sheet used`}
            >
              <span
                className={`gang__fill-used${overflows ? " is-over" : ""}`}
                style={{
                  width: `${Math.min(100, (usedHeightIn / size.heightIn) * 100)}%`,
                }}
              />
            </div>
            <p className="gang__fill-text">
              {overflows ? (
                <>
                  Your designs run {Math.ceil(usedHeightIn)}&quot; — past the
                  end of this sheet.
                </>
              ) : (
                <>
                  Using <strong>{Math.ceil(usedHeightIn)}&quot;</strong> of{" "}
                  {size.heightIn}&quot; —{" "}
                  <strong>{Math.floor(remainingIn)}&quot; still free</strong>.
                  Add more designs at no extra cost.
                </>
              )}
            </p>
          </div>
        ) : (
          <p className="gang__hint">
            Upload your designs and we&apos;ll nest them onto the sheet. You
            pay for the sheet, so fill as much of it as you like.
          </p>
        )}
      </div>

      <form className="quote-form gang__form" onSubmit={handleSubmit}>
        <div className="quote-form__row">
          <label htmlFor="GangUpload">1. Upload your designs</label>
          <input
            id="GangUpload"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            multiple
            onChange={(e) => {
              void addFiles(e.target.files);
              e.target.value = "";
            }}
          />
          <p className="quote-form__help">
            PNG with a transparent background prints best. Up to {MAX_FILES}{" "}
            designs, 1.5MB each.
          </p>
        </div>

        {uploads.length > 0 ? (
          <ul className="gang__list">
            {uploads.map((u) => {
              const dpi = dpiFor(u.naturalW, u.widthIn);
              const band = dpiBand(dpi);
              return (
                <li key={u.id} className="gang__item">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={u.url} alt="" className="gang__thumb" />
                  <div className="gang__item-body">
                    <span className="gang__item-name">{u.file.name}</span>
                    <span className={`gang__dpi gang__dpi--${band.tone}`}>
                      {dpi} DPI · {band.label}
                    </span>
                    <div className="gang__dims">
                      <label>
                        <span>W</span>
                        <input
                          type="number"
                          min={MIN_WIDTH_IN}
                          max={SHEET_WIDTH_IN}
                          step={0.25}
                          value={u.widthIn}
                          aria-label={`Width of ${u.file.name} in inches`}
                          onChange={(e) =>
                            updateUpload(u.id, {
                              widthIn: Number(e.target.value),
                            })
                          }
                        />
                      </label>
                      <span className="gang__times">×</span>
                      <span className="gang__h">{u.heightIn}&quot; tall</span>
                      <div className="gang__qty">
                        <button
                          type="button"
                          onClick={() => stepQty(u.id, -1)}
                          aria-label={`One fewer ${u.file.name}`}
                        >
                          −
                        </button>
                        <span>{u.qty}</span>
                        <button
                          type="button"
                          onClick={() => stepQty(u.id, 1)}
                          aria-label={`One more ${u.file.name}`}
                        >
                          +
                        </button>
                      </div>
                      <button
                        type="button"
                        className="gang__remove"
                        onClick={() => removeUpload(u.id)}
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : null}

        <fieldset className="gang__sizes">
          <legend>2. Sheet size</legend>
          <div className="gang__size-grid">
            {SHEET_SIZES.map((option) => (
              <button
                key={option.id}
                type="button"
                className={`gang__size${option.id === size.id ? " is-active" : ""}`}
                aria-pressed={option.id === size.id}
                onClick={() => setSizeId(option.id)}
              >
                <span className="gang__size-dim">
                  22&quot; × {option.heightIn}&quot;
                </span>
                <span className="gang__size-yards">{option.yards} yards</span>
                <span className="gang__size-price">
                  {formatMoney(priceFor(option, turnaround))}
                </span>
              </button>
            ))}
          </div>
          {neededSize ? (
            <p className="gang__upsize">
              Your designs need the {neededSize.yards}-yard sheet.{" "}
              <button type="button" onClick={() => setSizeId(neededSize.id)}>
                Switch to {formatMoney(priceFor(neededSize, turnaround))}
              </button>
            </p>
          ) : null}
        </fieldset>

        <fieldset className="gang__sizes">
          <legend>3. Turnaround</legend>
          <div className="gang__turn">
            {TURNAROUNDS.map((option) => {
              const closed = option.id === "rush" && !rushOpen;
              return (
                <button
                  key={option.id}
                  type="button"
                  className={`gang__size${option.id === turnaround ? " is-active" : ""}`}
                  aria-pressed={option.id === turnaround}
                  disabled={closed}
                  onClick={() => setChosenTurnaround(option.id)}
                >
                  <span className="gang__size-dim">
                    {option.id === "rush"
                      ? "Rush — same day"
                      : `Standard — ${STANDARD_TURNAROUND_DAYS} days`}
                  </span>
                  <span className="gang__size-yards">
                    {formatMoney(option.perYard)} a yard
                  </span>
                  <span className="gang__size-price">
                    {formatMoney(size.yards * option.perYard)}
                  </span>
                </button>
              );
            })}
          </div>
          <p className="quote-form__help">
            {rushWindow && !rushWindow.open ? (
              <strong>{describeRushWindow(rushWindow)}</strong>
            ) : (
              <>Rush is printed the same day — weekdays, in before 12 noon.</>
            )}{" "}
            {shopClock && turnaround === "standard" ? (
              <>
                Standard is {STANDARD_TURNAROUND_DAYS} working days — ordered
                now, ready <strong>{shopClock.ready}</strong>. We confirm
                before printing.
              </>
            ) : null}
          </p>
        </fieldset>

        <div className="quote-form__row">
          <label htmlFor="GangSheets">4. How many of this sheet?</label>
          <input
            id="GangSheets"
            type="number"
            min={1}
            max={MAX_SHEETS}
            step={1}
            value={sheets}
            onChange={(e) =>
              setSheets(clamp(Math.round(Number(e.target.value)), 1, MAX_SHEETS))
            }
          />
          <p className="quote-form__help">
            Identical copies of the sheet you&apos;ve built.
          </p>
        </div>

        <div className="quote-form__row">
          <label htmlFor="GangMargin">Gap between designs (inches)</label>
          <input
            id="GangMargin"
            type="number"
            min={0}
            max={1}
            step={0.0625}
            value={marginIn}
            onChange={(e) => setMarginIn(clamp(Number(e.target.value), 0, 1))}
          />
          <p className="quote-form__help">
            A small gap makes the transfers easier to cut apart.
          </p>
        </div>

        <div className="quote-form__row">
          <label htmlFor="GangNotes">Anything we should know?</label>
          <textarea
            id="GangNotes"
            rows={3}
            value={notes}
            maxLength={300}
            placeholder="Optional"
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>

        <div className="order-total" aria-live="polite">
          <ul className="order-total__lines">
            <li>
              <span>
                {size.yards}-yard sheet
                {turnaround === "rush" ? " (rush)" : ""}
                {sheets > 1 ? ` × ${sheets}` : ""}
              </span>
              <span>{formatMoney(price.subtotal)}</span>
            </li>
          </ul>
          <p className="order-total__sum">
            <span>Total</span>
            <span>{formatMoney(price.subtotal)}</span>
          </p>
        </div>

        {tooWide.length > 0 ? (
          <p className="quote-form__status" data-state="error">
            {tooWide.length} design{tooWide.length === 1 ? " is" : "s are"} too
            wide for the {SHEET_WIDTH_IN}&quot; sheet and{" "}
            {tooWide.length === 1 ? "hasn't" : "haven't"} been placed. Reduce
            the width to fit.
          </p>
        ) : null}

        {tooLongForAnySheet ? (
          <p className="quote-form__status" data-state="error">
            Your designs run {Math.ceil(usedHeightIn)}&quot;, longer than our
            biggest sheet ({LARGEST_SHEET.heightIn}&quot;). Please split them
            across two orders.
          </p>
        ) : null}

        <label className="gang__rights">
          <input
            type="checkbox"
            checked={rightsOk}
            onChange={(e) => setRightsOk(e.target.checked)}
          />
          <span>
            I own this artwork or have permission to print it, and I&apos;ve
            checked the files and sizes are right. See our{" "}
            <Link href="/terms">terms</Link>.
          </span>
        </label>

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
            uploads.length === 0 ||
            tooWide.length > 0 ||
            overflows ||
            !rightsOk
          }
        >
          {submitting
            ? "Taking you to checkout…"
            : `Continue to payment — ${formatMoney(price.subtotal)}`}
        </button>
      </form>
    </div>
  );
}

function GangCanvas({
  uploads,
  placements,
  sheetHeight,
  sheetLimitIn,
  marginIn,
  onMove,
}: {
  uploads: readonly Upload[];
  placements: readonly Placement[];
  sheetHeight: number;
  sheetLimitIn: number;
  marginIn: number;
  onMove: (next: readonly Placement[]) => void;
}) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragRef = useRef<{
    index: number;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  /** Inches per screen pixel, so a drag moves the piece under the cursor. */
  function inchesPerPixel(): number {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return 0;
    return SHEET_WIDTH_IN / rect.width;
  }

  function onPointerDown(event: React.PointerEvent, index: number) {
    const piece = placements[index];
    if (!piece) return;
    event.preventDefault();
    (event.currentTarget as Element).setPointerCapture?.(event.pointerId);
    dragRef.current = {
      index,
      startX: event.clientX,
      startY: event.clientY,
      origX: piece.xIn,
      origY: piece.yIn,
    };
  }

  function onPointerMove(event: React.PointerEvent) {
    const drag = dragRef.current;
    if (!drag) return;
    const scale = inchesPerPixel();
    if (scale === 0) return;
    onMove(
      placements.map((piece, i) =>
        i !== drag.index
          ? piece
          : {
              ...piece,
              xIn: round2(
                clamp(
                  drag.origX + (event.clientX - drag.startX) * scale,
                  0,
                  Math.max(0, SHEET_WIDTH_IN - piece.widthIn),
                ),
              ),
              yIn: round2(
                Math.max(0, drag.origY + (event.clientY - drag.startY) * scale),
              ),
            },
      ),
    );
  }

  function endDrag() {
    dragRef.current = null;
  }

  const urlFor = (id: string) => uploads.find((u) => u.id === id)?.url ?? "";

  // A tick every foot keeps a 10-yard sheet navigable.
  const ticks: number[] = [];
  for (let inch = 12; inch < sheetHeight; inch += 12) ticks.push(inch);

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${SHEET_WIDTH_IN} ${sheetHeight}`}
      className="gang__svg"
      role="img"
      aria-label={`Gang sheet layout, ${SHEET_WIDTH_IN} inches wide by ${Math.ceil(sheetHeight)} inches`}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
    >
      <defs>
        {/* One grid square per inch. */}
        <pattern
          id="gangGrid"
          width="1"
          height="1"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M 1 0 L 0 0 0 1"
            fill="none"
            stroke="rgba(13,13,13,.10)"
            strokeWidth="0.02"
          />
        </pattern>
      </defs>

      <rect width={SHEET_WIDTH_IN} height={sheetHeight} fill="#fff" />
      <rect width={SHEET_WIDTH_IN} height={sheetHeight} fill="url(#gangGrid)" />

      {/* Printable area, inset by the margin. */}
      <rect
        x={marginIn}
        y={marginIn}
        width={Math.max(0, SHEET_WIDTH_IN - marginIn * 2)}
        height={Math.max(0, Math.min(sheetLimitIn, sheetHeight) - marginIn * 2)}
        fill="none"
        stroke="rgba(15,123,163,.4)"
        strokeDasharray="0.25 0.2"
        strokeWidth="0.04"
      />

      {ticks.map((inch) => (
        <g key={inch}>
          <line
            x1="0"
            x2="0.5"
            y1={inch}
            y2={inch}
            stroke="rgba(13,13,13,.35)"
            strokeWidth="0.05"
          />
          <text
            x="0.7"
            y={inch + 0.42}
            fontSize="0.6"
            fill="rgba(13,13,13,.4)"
            style={{ userSelect: "none" }}
          >
            {inch}&quot;
          </text>
        </g>
      ))}

      {placements.map((piece, i) => (
        <g key={`${piece.id}-${piece.copy}`}>
          <image
            href={urlFor(piece.id)}
            x={piece.xIn}
            y={piece.yIn}
            width={piece.widthIn}
            height={piece.heightIn}
            preserveAspectRatio="none"
            style={{ cursor: "grab" }}
            onPointerDown={(e) => onPointerDown(e, i)}
          />
          <rect
            x={piece.xIn}
            y={piece.yIn}
            width={piece.widthIn}
            height={piece.heightIn}
            fill="none"
            stroke="rgba(15,123,163,.5)"
            strokeWidth="0.03"
            pointerEvents="none"
          />
        </g>
      ))}

      {/* Where the sheet they're buying actually ends. */}
      {sheetHeight > sheetLimitIn ? (
        <>
          <rect
            x="0"
            y={sheetLimitIn}
            width={SHEET_WIDTH_IN}
            height={sheetHeight - sheetLimitIn}
            fill="rgba(147,32,32,.10)"
            pointerEvents="none"
          />
          <line
            x1="0"
            x2={SHEET_WIDTH_IN}
            y1={sheetLimitIn}
            y2={sheetLimitIn}
            stroke="rgba(147,32,32,.75)"
            strokeWidth="0.08"
            pointerEvents="none"
          />
        </>
      ) : null}
    </svg>
  );
}

function readDimensions(url: string): Promise<{ w: number; h: number }> {
  return new Promise((resolve) => {
    const img = new window.Image();
    img.onload = () =>
      resolve({ w: img.naturalWidth || 1, h: img.naturalHeight || 1 });
    img.onerror = () => resolve({ w: 1, h: 1 });
    img.src = url;
  });
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(Math.max(value, min), max);
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}
