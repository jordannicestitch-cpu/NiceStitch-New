"use client";

import { useCallback, useRef, useState } from "react";
import {
  MAX_PRINT_HEIGHT_IN,
  MAX_PRINT_WIDTH_IN,
  type Placement,
} from "@/lib/dtg";

// Drawn as SVG rather than a photo so the printable area is geometrically
// exact: the rectangle below really is MAX_PRINT_WIDTH_IN x MAX_PRINT_HEIGHT_IN,
// so an inch on screen is an inch on the press. It also recolours instantly
// when the customer picks a different garment colour.

const VIEW_W = 800;
const VIEW_H = 900;

// Print area, centred on the chest. Its aspect matches 16:21 so inches map
// evenly on both axes.
const AREA_X = 250;
const AREA_Y = 240;
const AREA_W = 300;
const AREA_H = 394;

const PX_PER_INCH_X = AREA_W / MAX_PRINT_WIDTH_IN;
const PX_PER_INCH_Y = AREA_H / MAX_PRINT_HEIGHT_IN;

const TEE_PATH =
  "M250 92 C262 150, 330 178, 400 178 C470 178, 538 150, 550 92 L628 118 L742 214 L690 352 L612 322 L612 846 L188 846 L188 322 L110 352 L58 214 L172 118 Z";

type Props = {
  artworkUrl: string | null;
  placement: Placement;
  onPlacementChange: (next: Placement) => void;
  shirtColor: string;
  showGrid: boolean;
};

type Drag =
  | { mode: "move"; startX: number; startY: number; origX: number; origY: number }
  | { mode: "resize"; startX: number; origW: number; origH: number };

export function ShirtMockup({
  artworkUrl,
  placement,
  onPlacementChange,
  shirtColor,
  showGrid,
}: Props) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragRef = useRef<Drag | null>(null);
  const [dragging, setDragging] = useState(false);

  /** Screen pixels → SVG units, so dragging tracks the cursor at any scale. */
  const toSvgScale = useCallback(() => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return 1;
    return VIEW_W / rect.width;
  }, []);

  const clamp = (value: number, min: number, max: number) =>
    Math.min(Math.max(value, min), max);

  function handlePointerDown(event: React.PointerEvent, mode: Drag["mode"]) {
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

  function handlePointerMove(event: React.PointerEvent) {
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

    // Resize from the corner, keeping the artwork's aspect ratio.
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
        viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
        className="mockup__svg"
        role="img"
        aria-label={
          artworkUrl
            ? "Preview of your artwork positioned on the shirt"
            : "Blank shirt preview — upload artwork to see it here"
        }
        onPointerMove={handlePointerMove}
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
              stroke="rgba(13,13,13,.22)"
              strokeWidth="1"
            />
          </pattern>
        </defs>

        {/* Garment */}
        <path
          d={TEE_PATH}
          fill={shirtColor}
          stroke="rgba(13,13,13,.28)"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        {/* Collar */}
        <path
          d="M250 92 C262 150, 330 178, 400 178 C470 178, 538 150, 550 92"
          fill="none"
          stroke="rgba(13,13,13,.28)"
          strokeWidth="6"
        />

        {/* Printable area */}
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
          stroke="rgba(15,123,163,.55)"
          strokeDasharray="6 5"
          strokeWidth="2"
        />

        {/* Artwork */}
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
              onPointerDown={(e) => handlePointerDown(e, "move")}
            />
          </g>
        ) : null}

        {/* Selection box + handles, mirroring a design tool */}
        {artworkUrl ? (
          <g className="mockup__handles">
            <rect
              x={artX}
              y={artY}
              width={artW}
              height={artH}
              fill="none"
              stroke="#0f7ba3"
              strokeWidth="2"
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
                r="8"
                fill="#fff"
                stroke="#0f7ba3"
                strokeWidth="3"
                pointerEvents="none"
              />
            ))}
            {/* Bottom-right is the live resize grip */}
            <circle
              cx={artX + artW}
              cy={artY + artH}
              r="11"
              fill="#0f7ba3"
              stroke="#fff"
              strokeWidth="3"
              style={{ cursor: "nwse-resize" }}
              onPointerDown={(e) => handlePointerDown(e, "resize")}
            />
          </g>
        ) : null}
      </svg>

      {!artworkUrl ? (
        <p className="mockup__empty">
          Upload artwork to see it on the shirt. The dashed box is the
          printable area — {MAX_PRINT_WIDTH_IN}&quot; × {MAX_PRINT_HEIGHT_IN}
          &quot; at most.
        </p>
      ) : (
        <p className="mockup__hint">
          Drag the artwork to move it. Drag the blue corner to resize.
        </p>
      )}
    </div>
  );
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
