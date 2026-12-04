import type { Metadata } from "next";
import Link from "next/link";
import { DigitizingForm } from "./_components/DigitizingForm";
import { stripeConfigured, stripeIsLiveMode } from "@/lib/stripe";
import { formatMoney } from "@/lib/catalog";
import { DIGITIZING_PRICE } from "@/lib/digitizing";

export const metadata: Metadata = {
  title: "Embroidery Digitizing — Artwork to DST, $30 Flat | Nice Stitch",
  description:
    "Send us your logo and we'll turn it into an embroidery stitch file. $30 flat per design, whatever the artwork, ready the next working day. DST, PES, EXP or JEF.",
};

export default function DigitizingPage() {
  const configured = stripeConfigured();
  const live = stripeIsLiveMode();

  return (
    <section className="product-section">
      <div className="wrap">
        <nav className="breadcrumbs" aria-label="Breadcrumb">
          <Link href="/">Home</Link> <span aria-hidden="true">›</span>{" "}
          <Link href="/services">Services</Link>{" "}
          <span aria-hidden="true">›</span> <span>Digitizing</span>
        </nav>

        <header className="product-head">
          <div>
            <h1>Embroidery Digitizing — Artwork to a Stitch File</h1>
            <p className="product-price">
              <strong>{formatMoney(DIGITIZING_PRICE)}</strong> per design
              <span className="product-price__alt">
                Flat fee · ready the next working day
              </span>
            </p>
          </div>
          <ul className="product-highlights">
            <li>
              <strong>One flat price</strong> — however complex the artwork
            </li>
            <li>
              <strong>Next working day</strong> — order Friday, ready Monday
            </li>
            <li>
              <strong>Digitized to your exact size</strong> — tell us the
              inches
            </li>
            <li>
              <strong>DST as standard</strong> — or PES, EXP, JEF on request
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

        <div className="product-layout">
          <DigitizingForm />

          <aside className="product-aside">
            <h2>What digitizing is</h2>
            <p>
              An embroidery machine can&apos;t read a logo the way a printer
              can. It needs a stitch file — a set of instructions telling the
              needle where to go, in what order, with which stitch type. Making
              that file from your artwork is digitizing, and it&apos;s a
              one-off: once it exists you can sew it as many times as you like.
            </p>

            <h2>Why we ask for the size</h2>
            <p>
              A stitch file is built for one specific size. Scaling it up later
              stretches the stitches apart and scaling it down packs them
              together, so neither works — the file has to be made at the size
              you&apos;ll sew. If you need the same logo on a cap and a jacket
              back, those are two files.
            </p>

            <h2>What you get</h2>
            <p>
              A DST file by default, which almost every commercial machine
              reads. Ask in the notes if you need PES, EXP or JEF instead and
              we&apos;ll send that as well. We&apos;ll email it to you when
              it&apos;s done.
            </p>

            <h2>Want us to sew it too?</h2>
            <p>
              Embroidery itself is priced per piece and depends on stitch
              count, so it isn&apos;t something we can total up online —{" "}
              <Link href="/quote">send us a quote request</Link> with your
              garment count and we&apos;ll price it. Rates are on the{" "}
              <Link href="/pricing">pricing page</Link>.
            </p>
          </aside>
        </div>
      </div>
    </section>
  );
}
