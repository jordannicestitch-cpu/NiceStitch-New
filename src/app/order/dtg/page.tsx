import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { DtgOrderForm } from "./_components/DtgOrderForm";
import { stripeConfigured, stripeIsLiveMode } from "@/lib/stripe";

export const metadata: Metadata = {
  title: "Custom DTG Printed Shirts — No Minimum | Nice Stitch",
  description:
    "Direct-to-garment printing in the LA Fashion District. No minimum — print 1 or 100. $25 per piece next day, $15 each at 25+. Print on garments you supply.",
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

        <div className="product-layout">
          <div className="product-media">
            <Image
              src="/assets/img/dtg.jpg"
              alt="A DTG printer printing a full-colour design directly onto a shirt"
              width={1600}
              height={1067}
              priority
            />
          </div>

          <div className="product-detail">
            <h1>Custom DTG Printed Shirts &amp; Tanks — No Minimum</h1>

            <p className="product-price">
              <strong>$25</strong> per piece
              <span className="product-price__alt">
                $15 each at 25+ · $35 same day
              </span>
            </p>

            <ul className="product-highlights">
              <li>
                <strong>No minimums</strong> — print 1 or 100+
              </li>
              <li>
                <strong>Full colour, no setup fees</strong> — front print, any
                size
              </li>
              <li>
                <strong>Printed on garments you supply</strong> — need blanks?
                We&apos;ll quote them
              </li>
              <li>
                <strong>Local pickup</strong> at 1301 S Main St, Unit 103
              </li>
            </ul>

            {!configured ? (
              <p className="quote-form__status" data-state="error">
                Online payment isn&apos;t switched on yet — please{" "}
                <Link href="/quote">request a quote</Link> and we&apos;ll
                follow up.
              </p>
            ) : null}

            {configured && !live ? (
              <p className="quote-form__status" data-state="error">
                <strong>Test mode.</strong> No real payment is taken.
              </p>
            ) : null}

            <DtgOrderForm />
          </div>
        </div>

        <div className="product-info">
          <h2>How ordering works</h2>
          <ol>
            <li>Choose your sizes, turnaround and print location.</li>
            <li>Pay by card, or request a quote if your job needs one.</li>
            <li>
              Send us print-ready artwork — PNG with a transparent background,
              sized for print.
            </li>
            <li>
              We confirm artwork and turnaround with you before anything goes
              on press.
            </li>
          </ol>

          <h2>What affects the price</h2>
          <p>
            DTG is priced per piece, and the rate drops at 25. Everything on
            our <Link href="/pricing">pricing page</Link> is the printing
            itself, on garments you bring us. If you need us to supply blanks,
            print on the back, or pack and ship the order, those are quoted
            separately — we&apos;d rather price them properly than guess.
          </p>
        </div>
      </div>
    </section>
  );
}
