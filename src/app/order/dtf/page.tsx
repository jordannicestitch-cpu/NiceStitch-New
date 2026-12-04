import type { Metadata } from "next";
import Link from "next/link";
import { GangSheetBuilder } from "./_components/GangSheetBuilder";
import { stripeConfigured, stripeIsLiveMode } from "@/lib/stripe";
import { formatMoney } from "@/lib/catalog";
import {
  LARGEST_SHEET,
  SHEET_WIDTH_IN,
  SMALLEST_SHEET,
  priceFor,
} from "@/lib/gangsheet";

export const metadata: Metadata = {
  title: 'Build a DTF Gang Sheet — 22" Wide, Priced by the Inch | Nice Stitch',
  description:
    'Build your own DTF gang sheet in the browser. 22" wide sheets from 4 to 10 yards at $10 a yard, or $15 a yard for rush. One flat price per sheet — gang as many designs onto it as you can fit.',
};

export default function DtfOrderPage() {
  const configured = stripeConfigured();
  const live = stripeIsLiveMode();

  return (
    <section className="product-section">
      <div className="wrap">
        <nav className="breadcrumbs" aria-label="Breadcrumb">
          <Link href="/">Home</Link> <span aria-hidden="true">›</span>{" "}
          <Link href="/services">Services</Link>{" "}
          <span aria-hidden="true">›</span> <span>DTF Transfers</span>
        </nav>

        <header className="product-head">
          <div>
            <h1>Build Your Own DTF Gang Sheet</h1>
            <p className="product-price">
              <strong>{formatMoney(priceFor(SMALLEST_SHEET, "standard"))}</strong>{" "}
              per sheet
              <span className="product-price__alt">
                $10 a yard in 3 days · $15 same-day rush ·{" "}
                {SMALLEST_SHEET.yards} to {LARGEST_SHEET.yards} yards
              </span>
            </p>
          </div>
          <ul className="product-highlights">
            <li>
              <strong>{SHEET_WIDTH_IN}&quot; wide film</strong> — 4 to 10 yard
              sheets
            </li>
            <li>
              <strong>One flat price per sheet</strong> — however much you fit
            </li>
            <li>
              <strong>3 working days</strong>, or same day if it&apos;s in
              before noon
            </li>
            <li>
              <strong>Gang as many designs as you like</strong> onto one sheet
            </li>
            <li>
              <strong>Ready to press</strong> — or{" "}
              <Link href="/quote">we press them for you</Link>
            </li>
          </ul>
        </header>

        {!configured ? (
          <p className="quote-form__status" data-state="error">
            Online payment isn&apos;t switched on yet — please{" "}
            <Link href="/quote">request a quote</Link> and we&apos;ll follow
            up.
          </p>
        ) : null}

        {configured && !live ? (
          <p className="quote-form__status" data-state="error">
            <strong>Test mode.</strong> No real payment is taken.
          </p>
        ) : null}

        <GangSheetBuilder />

        <div className="product-info">
          <h2>How the price works</h2>
          <p>
            You buy a whole sheet. The film is {SHEET_WIDTH_IN}&quot; wide and
            costs $10 a yard — or $15 a yard if you need it rushed — in fixed
            lengths from {SMALLEST_SHEET.yards} yards (
            {formatMoney(priceFor(SMALLEST_SHEET, "standard"))}) to{" "}
            {LARGEST_SHEET.yards} yards (
            {formatMoney(priceFor(LARGEST_SHEET, "standard"))}) — and the
            price is the same whether you put one design on it or a hundred.
          </p>
          <p>
            <strong>Standard is 3 working days</strong> — the builder shows
            the date your sheet would be ready before you pay. Weekends
            aren&apos;t working days, so a Friday order is ready Wednesday.
          </p>
          <p>
            <strong>Rush is same-day printing.</strong> We can only promise it
            on weekdays for orders placed before 12 noon, so the option turns
            itself off outside those hours rather than taking your money for a
            day we can&apos;t hit. Weekend orders go on Monday. So it pays to fill the sheet: pack your designs
            in, add the extra sizes you know you&apos;ll want, and use the{" "}
            <strong>Auto-nest</strong> button to squeeze them together. The bar
            under the sheet shows how much room you have left.
          </p>

          <h2>Getting files that print well</h2>
          <ol>
            <li>
              <strong>PNG with a transparent background.</strong> Anything
              white in the file prints as white ink.
            </li>
            <li>
              <strong>300 DPI at the size you want it printed.</strong> The
              builder shows the resolution for each design as you resize it —
              if it turns orange or red, the file is too small for that size.
            </li>
            <li>
              <strong>Leave the gap.</strong> The default {`0.125`}&quot;
              between designs is there so you can cut them apart.
            </li>
          </ol>

          <h2>Want them pressed on?</h2>
          <p>
            We can press your transfers onto garments you bring us — $18 full
            front, $12 left chest, dropping to $12 and $8 at 25+ pieces. That
            needs a garment count and sizes, so{" "}
            <Link href="/quote">send us a quote request</Link> and we&apos;ll
            put it together. Full rates are on our{" "}
            <Link href="/pricing">pricing page</Link>.
          </p>
        </div>
      </div>
    </section>
  );
}
