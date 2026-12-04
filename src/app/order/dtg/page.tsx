import type { Metadata } from "next";
import Link from "next/link";
import { DtgOrderForm } from "./_components/DtgOrderForm";
import { stripeConfigured, stripeIsLiveMode } from "@/lib/stripe";

export const metadata: Metadata = {
  title: "Custom DTG Printed Shirts — No Minimum | Nice Stitch",
  description:
    "Direct-to-garment printing in the LA Fashion District. No minimum — print 1 or 100. $25 per print next day, $15 each at 25+. Bring your own garments.",
};

export default function DtgOrderPage() {
  const configured = stripeConfigured();
  const live = stripeIsLiveMode();

  return (
    <section className="product-section">
      <div className="wrap">
        <nav className="breadcrumbs" aria-label="Breadcrumb">
          <Link href="/">Home</Link> <span aria-hidden="true">›</span>{" "}
          <Link href="/services">Services</Link>{" "}
          <span aria-hidden="true">›</span> <span>DTG Printing</span>
        </nav>

        {/* Header runs full width so the builder below gets the whole page. */}
        <header className="product-head">
          <div>
            <h1>Custom DTG Printed Shirts &amp; Tanks — No Minimum</h1>
            <p className="product-price">
              <strong>$25</strong> per print
              <span className="product-price__alt">
                $15 each at 25+ · $35 same day, in before noon
              </span>
            </p>
          </div>
          <ul className="product-highlights">
            <li>
              <strong>No minimums</strong> — print 1 or 100+
            </li>
            <li>
              <strong>Full colour, no setup fees</strong> — up to 16&quot; ×
              21&quot;
            </li>
            <li>
              <strong>You supply the garments</strong> — we print them
            </li>
            <li>
              <strong>Same day available</strong> — weekdays, in before 12 noon
            </li>
            <li>
              <strong>Next day</strong> — weekdays, from the next morning
              after 6pm
            </li>
            <li>
              <strong>Local pickup</strong> at 1301 S Main St, Unit 103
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

        <DtgOrderForm />

        <div className="product-info">
          <h2>How ordering works</h2>
          <ol>
            <li>Pick a shirt colour for the preview and upload your artwork.</li>
            <li>Drag it into position and set the print size.</li>
            <li>Tell us the sizes you&apos;re bringing, and pay by card.</li>
            <li>
              The form shows the date your order will be ready before you pay.
            </li>
            <li>
              We confirm artwork and turnaround with you before anything goes
              on press.
            </li>
          </ol>

          <h2>What affects the price</h2>
          <p>
            DTG is priced per print, per garment, and the rate drops at 25
            pieces. A front-and-back job is two prints, so it costs twice the
            per-piece rate. Everything on our{" "}
            <Link href="/pricing">pricing page</Link> is the printing itself —
            we don&apos;t stock blanks, so you bring the garments. Need us to
            pack and ship? That&apos;s{" "}
            <Link href="/quote">quoted separately</Link>.
          </p>
        </div>
      </div>
    </section>
  );
}
