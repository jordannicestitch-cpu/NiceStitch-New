import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { SCREEN_PRINT_MIN_QTY } from "@/lib/catalog";

export const metadata: Metadata = {
  title: "Screen Printing — From $4 a Shirt | BT Studios",
  description:
    "Bulk screen printing in the LA Fashion District. $4 per shirt for one colour up to $7 for four, on garments you supply. Best per-piece cost on larger runs.",
};

export default function ScreenPrintingPage() {
  return (
    <section className="product-section">
      <div className="wrap">
        <nav className="breadcrumbs" aria-label="Breadcrumb">
          <Link href="/">Home</Link> <span aria-hidden="true">›</span>{" "}
          <span>Screen Printing</span>
        </nav>

        <header className="product-head">
          <div>
            <h1>Screen Printing</h1>
            <p className="product-price">
              <strong>$4</strong> per shirt
              <span className="product-price__alt">
                1 colour · up to $7 for 4 colours
              </span>
            </p>
          </div>
          <ul className="product-highlights">
            <li>
              <strong>Best price at volume</strong> — the cheapest way to run
              bulk apparel
            </li>
            <li>
              <strong>Bold, long-lasting colour</strong> that survives washing
            </li>
            <li>
              <strong>{SCREEN_PRINT_MIN_QTY}-piece minimum</strong> — below
              that, DTG is the better fit
            </li>
            <li>
              <strong>You supply the garments</strong> — we print them
            </li>
          </ul>
        </header>

        <div className="product-layout">
          <div>
            <table className="price-table">
              <thead>
                <tr>
                  <th>Colours in the design</th>
                  <th>Per shirt</th>
                </tr>
              </thead>
              <tbody>
                <tr><td>1 colour</td><td>$4</td></tr>
                <tr><td>2 colours</td><td>$5</td></tr>
                <tr><td>3 colours</td><td>$6</td></tr>
                <tr><td>4 colours</td><td>$7</td></tr>
              </tbody>
            </table>
            <p className="price-card__note">
              Every print gets a white underbase — it keeps colours bright and
              stops them cracking and chipping. The underbase counts as one
              colour, so a one-colour design on a dark shirt is priced as two.
            </p>

            <div className="order-next">
              <h2>Ready to order?</h2>
              <p>
                Screen printing is orderable online — pick it on the order
                form, choose how many colours, and pay by card.
              </p>
              <p>
                <Link className="btn btn--primary" href="/order">
                  Order screen printing
                </Link>{" "}
                <Link className="btn btn--ghost" href="/quote">
                  Ask for a quote
                </Link>
              </p>
            </div>

            <div className="product-info">
              <h2>When to choose screen printing</h2>
              <p>
                Screen printing sets up once per colour and then runs cheaply,
                so the more shirts you print the better it gets. Under{" "}
                {SCREEN_PRINT_MIN_QTY} pieces the setup outweighs the saving
                and <Link href="/order/dtg">DTG</Link> is both cheaper and
                faster. Above it, nothing beats screen for cost per shirt.
              </p>
              <p>
                It handles spot colours and multi-colour designs on tees,
                hoodies, totes and more. Photographic artwork with gradients is
                better suited to DTG or{" "}
                <Link href="/order/dtf">DTF transfers</Link>.
              </p>
            </div>
          </div>

          <aside className="product-aside">
            <Image
              src="/assets/img/screen-printing.jpg"
              alt="Screen printing a t-shirt in the workshop"
              width={1400}
              height={2100}
              className="product-aside__img"
            />
          </aside>
        </div>
      </div>
    </section>
  );
}
