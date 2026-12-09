import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Banners & Signage — From $75 | BT Studios",
  description:
    "Vinyl banners, step and repeat backdrops and foam board signs in the LA Fashion District. Foam board from $75, banners from $180, orderable online.",
};

export default function BannersPage() {
  return (
    <section className="product-section">
      <div className="wrap">
        <nav className="breadcrumbs" aria-label="Breadcrumb">
          <Link href="/">Home</Link> <span aria-hidden="true">›</span>{" "}
          <span>Banners &amp; Signage</span>
        </nav>

        <header className="product-head">
          <div>
            <h1>Banners &amp; Signage</h1>
            <p className="product-price">
              <strong>$75</strong> foam board sign
              <span className="product-price__alt">
                Vinyl banners from $180
              </span>
            </p>
          </div>
          <ul className="product-highlights">
            <li>
              <strong>Storefronts, trade shows, events</strong>
            </li>
            <li>
              <strong>Indoor and outdoor vinyl</strong>
            </li>
            <li>
              <strong>Grommets and finishing</strong> on request
            </li>
            <li>
              <strong>Fixed sizes orderable online</strong> — custom sizes
              quoted
            </li>
          </ul>
        </header>

        <div className="product-layout">
          <div>
            <table className="price-table">
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Price</th>
                </tr>
              </thead>
              <tbody>
                <tr><td>Foam board sign, 24&quot; x 36&quot;</td><td>$75</td></tr>
                <tr><td>Banner, 72&quot; x 24&quot;</td><td>$180</td></tr>
                <tr><td>Banner, 120&quot; x 60&quot;</td><td>$250</td></tr>
                <tr><td>Step &amp; repeat, 10&apos; x 8&apos; with stand</td><td>$400</td></tr>
              </tbody>
            </table>
            <p className="price-card__note">
              These are our stock sizes, and the ones you can buy online.
              Anything cut to your own dimensions is quoted — tell us the size
              and where it&apos;s going.
            </p>

            <div className="order-next">
              <h2>Ready to order?</h2>
              <p>
                The four sizes above are fixed-price and can be paid for now.
                For a custom size, send the dimensions and we&apos;ll come back
                with a number.
              </p>
              <p>
                <Link className="btn btn--primary" href="/order">
                  Order a banner
                </Link>{" "}
                <Link className="btn btn--ghost" href="/quote">
                  Quote a custom size
                </Link>
              </p>
            </div>

            <div className="product-info">
              <h2>Artwork for large format</h2>
              <p>
                A banner is viewed from several feet away, so it doesn&apos;t
                need the resolution a shirt print does — but it does need to be
                built at the right proportions. Send vector artwork where you
                have it. If all you have is a logo file, send it anyway and
                we&apos;ll tell you whether it will hold up at size.
              </p>

              <h2>Step and repeat</h2>
              <p>
                The 10&apos; x 8&apos; step and repeat comes with its stand,
                which is the part people forget to budget for. It&apos;s the
                usual choice for a photo backdrop at an event or launch.
              </p>
            </div>
          </div>

          <aside className="product-aside">
            <Image
              src="/assets/img/banners.jpg"
              alt="Large-format vinyl printing equipment"
              width={1400}
              height={932}
              className="product-aside__img"
            />
          </aside>
        </div>
      </div>
    </section>
  );
}
