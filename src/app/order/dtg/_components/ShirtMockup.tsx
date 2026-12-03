"use client";

import { useCallback, useRef, useState } from "react";
import {
  MAX_PRINT_HEIGHT_IN,
  MAX_PRINT_WIDTH_IN,
  shirtSrc,
  type Placement,
} from "@/lib/dtg";

// The garment photos are 1400x1400 flat-lays of the same pose, so one set of
// print-area coordinates works for both.
//
// Measured off the photo: the shirt body is 749px wide at the hem. Taking that
// as a 22" body gives ~34px per inch, so the 16" x 21" press area is 545 x 714
// px, centred on the body and starting below the collar. The resulting aspect
// (0.763) matches 16:21 (0.762), so an inch across equals an inch down and the
// grid squares really are square.
const VIEW = 1400;
const AREA_X = 431;
const AREA_Y = 415;
const AREA_W = 545;
const AREA_H = 714;

const PX_PER_INCH_X = AREA_W / MAX_PRINT_WIDTH_IN;
const PX_PER_INCH_Y = AREA_H / MAX_PRINT_HEIGHT_IN;

type Props = {
  artworkUrl: string | null;
  placement: Placement;
  onPlacementChange: (next: Placement) => void;
  shirt: string;
  showGrid: boolean;
};

type Drag =
  | { mode: "move"; startX: number; startY: number; origX: number; origY: number }
  | { mode: "resize"; startX: number; origW: number; origH: number };

export function ShirtMockup({
  artworkUrl,
  placement,
  onPlacementChange,
  shirt,
  showGrid,
}: Props) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragRef = useRef<Drag | null>(null);
  const [dragging, setDragging] = useState(false);

  /** Screen pixels → SVG units, so dragging tracks the cursor at any size. */
  const toSvgScale = useCallback(() => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return 1;
    return VIEW / rect.width;
  }, []);

  const clamp = (v: number, min: number, max: number) =>
    Math.min(Math.max(v, min), max);

  function onPointerDown(event: React.PointerEvent, mode: Drag["mode"]) {
    if (!artworkUrl) return;
    event.preventDefault();
    event.stopPropagation();
    (event.target as Element).setPointerCapture?.(event.pointerId);
    dragRef.current =
      mode === "move"
        ? {
            mode,
            startX: event.clientX,
            startY: event.clientY,
            origX: placement.xIn,
            origY: placement.yIn,
          }
        : {
            mode,
            startX: event.clientX,
            origW: placement.widthIn,
            origH: placement.heightIn,
          };
    setDragging(true);
  }

  function onPointerMove(event: React.PointerEvent) {
    const drag = dragRef.current;
    if (!drag) return;
    const scale = toSvgScale();

    if (drag.mode === "move") {
      const dxIn = ((event.clientX - drag.startX) * scale) / PX_PER_INCH_X;
      const dyIn = ((event.clientY - drag.startY) * scale) / PX_PER_INCH_Y;
      onPlacementChange({
        ...placement,
        xIn: round2(
          clamp(drag.origX + dxIn, 0, MAX_PRINT_WIDTH_IN - placement.widthIn),
        ),
        yIn: round2(
          clamp(drag.origY + dyIn, 0, MAX_PRINT_HEIGHT_IN - placement.heightIn),
        ),
      });
      return;
    }

    const dxIn = ((event.clientX - drag.startX) * scale) / PX_PER_INCH_X;
    const aspect = drag.origH / drag.origW;
    let widthIn = clamp(drag.origW + dxIn, 1, MAX_PRINT_WIDTH_IN - placement.xIn);
    let heightIn = widthIn * aspect;
    if (heightIn > MAX_PRINT_HEIGHT_IN - placement.yIn) {
      heightIn = MAX_PRINT_HEIGHT_IN - placement.yIn;
      widthIn = heightIn / aspect;
    }
    onPlacementChange({
      ...placement,
      widthIn: round2(widthIn),
      heightIn: round2(heightIn),
    });
  }

  function endDrag() {
    dragRef.current = null;
    setDragging(false);
  }

  const artX = AREA_X + placement.xIn * PX_PER_INCH_X;
  const artY = AREA_Y + placement.yIn * PX_PER_INCH_Y;
  const artW = placement.widthIn * PX_PER_INCH_X;
  const artH = placement.heightIn * PX_PER_INCH_Y;

  return (
    <div className="mockup">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${VIEW} ${VIEW}`}
        className="mockup__svg"
        role="img"
        aria-label={
          artworkUrl
            ? "Preview of your artwork positioned on the shirt"
            : "Blank shirt — upload artwork to see it here"
        }
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerLeave={endDrag}
      >
        <defs>
          <clipPath id="printArea">
            <rect x={AREA_X} y={AREA_Y} width={AREA_W} height={AREA_H} />
          </clipPath>
          <pattern
            id="inchGrid"
            width={PX_PER_INCH_X}
            height={PX_PER_INCH_Y}
            patternUnits="userSpaceOnUse"
          >
            <path
              d={`M ${PX_PER_INCH_X} 0 L 0 0 0 ${PX_PER_INCH_Y}`}
              fill="none"
              stroke="rgba(90,90,90,.35)"
              strokeWidth="1"
            />
          </pattern>
        </defs>

        {/* Garment photo */}
        <image
          href={shirtSrc(shirt)}
          x={0}
          y={0}
          width={VIEW}
          height={VIEW}
          preserveAspectRatio="xMidYMid slice"
        />

        {showGrid ? (
          <rect
            x={AREA_X}
            y={AREA_Y}
            width={AREA_W}
            height={AREA_H}
            fill="url(#inchGrid)"
          />
        ) : null}
        <rect
          x={AREA_X}
          y={AREA_Y}
          width={AREA_W}
          height={AREA_H}
          fill="none"
          stroke="rgba(15,123,163,.6)"
          strokeDasharray="10 8"
          strokeWidth="3"
        />

        {artworkUrl ? (
          <g clipPath="url(#printArea)">
            <image
              href={artworkUrl}
              x={artX}
              y={artY}
              width={artW}
              height={artH}
              preserveAspectRatio="none"
              style={{ cursor: dragging ? "grabbing" : "grab" }}
              onPointerDown={(e) => onPointerDown(e, "move")}
            />
          </g>
        ) : null}

        {artworkUrl ? (
          <g>
            <rect
              x={artX}
              y={artY}
              width={artW}
              height={artH}
              fill="none"
              stroke="#0f7ba3"
              strokeWidth="3"
              pointerEvents="none"
            />
            {[
              [artX, artY],
              [artX + artW, artY],
              [artX, artY + artH],
            ].map(([cx, cy], i) => (
              <circle
                key={i}
                cx={cx}
                cy={cy}
                r="12"
                fill="#fff"
                stroke="#0f7ba3"
                strokeWidth="4"
                pointerEvents="none"
              />
            ))}
            <circle
              cx={artX + artW}
              cy={artY + artH}
              r="16"
              fill="#0f7ba3"
              stroke="#fff"
              strokeWidth="4"
              style={{ cursor: "nwse-resize" }}
              onPointerDown={(e) => onPointerDown(e, "resize")}
            />
          </g>
        ) : null}
      </svg>

      <p className={artworkUrl ? "mockup__hint" : "mockup__empty"}>
        {artworkUrl
          ? "Drag the artwork to move it. Drag the blue corner to resize."
          : `Pick a shirt, then upload artwork. The dashed box is the printable area — ${MAX_PRINT_WIDTH_IN}" × ${MAX_PRINT_HEIGHT_IN}" at most.`}
      </p>
    </div>
  );
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
