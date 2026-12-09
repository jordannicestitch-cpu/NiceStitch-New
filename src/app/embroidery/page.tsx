import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { formatMoney } from "@/lib/catalog";
import { DIGITIZING_PRICE } from "@/lib/digitizing";

export const metadata: Metadata = {
  title: "Embroidery — Left Chest From $7 | BT Studios",
  description:
    "Stitched logos and lettering on hats, polos, jackets and uniforms in the LA Fashion District. Left chest from $7, full front from $50, digitizing $30 flat.",
};

export default function EmbroideryPage() {
  return (
    <section className="product-section">
      <div className="wrap">
        <nav className="breadcrumbs" aria-label="Breadcrumb">
          <Link href="/">Home</Link> <span aria-hidden="true">›</span>{" "}
          <span>Embroidery</span>
        </nav>

        <header className="product-head">
          <div>
            <h1>Embroidery</h1>
            <p className="product-price">
              <strong>$9</strong> left chest
              <span className="product-price__alt">
                $7 each at 25+ · full front from $50
              </span>
            </p>
          </div>
          <ul className="product-highlights">
            <li>
              <strong>Hats, polos, jackets</strong>, bags and uniforms
            </li>
            <li>
              <strong>Durable, premium finish</strong> — stitched, not printed
            </li>
            <li>
              <strong>Digitizing {formatMoney(DIGITIZING_PRICE)} flat</strong>{" "}
              — orderable online
            </li>
            <li>
              <strong>You supply the garments</strong> — we stitch them
            </li>
          </ul>
        </header>

        <div className="product-layout">
          <div>
            <table className="price-table">
              <thead>
                <tr>
                  <th>Placement</th>
                  <th>1 to 24</th>
                  <th>25+</th>
                </tr>
              </thead>
              <tbody>
                <tr><td>Left chest</td><td>$9</td><td>$7</td></tr>
                <tr><td>Full front</td><td>$70</td><td>$50</td></tr>
              </tbody>
            </table>
            <p className="price-card__note">
              Price per piece. The final figure depends on stitch count, which
              is why embroidery is quoted rather than sold online — a dense
              logo takes far more thread and machine time than a simple one.
              Large or detailed artwork is priced per design.
            </p>

            <div className="order-next">
              <h2>Need the stitch file first?</h2>
              <p>
                Before anything can be embroidered, your artwork has to be
                digitized — turned into a stitch file the machine can read.
                That part is a flat{" "}
                {formatMoney(DIGITIZING_PRICE)} and you can order it right
                now, ready the next working day.
              </p>
              <p>
                <Link className="btn btn--primary" href="/order/digitizing">
                  Order digitizing
                </Link>{" "}
                <Link className="btn btn--ghost" href="/quote">
                  Quote for embroidery
                </Link>
              </p>
            </div>

            <div className="product-info">
              <h2>How embroidery is priced</h2>
              <p>
                An embroidery machine is paid for in stitches, not ink. A small
                left-chest logo might be 6,000 stitches; a dense full front can
                be ten times that, which is why the two sit so far apart on the
                table above. Send us the artwork and the garment count and
                we&apos;ll give you a firm number.
              </p>

              <h2>Digitizing is a one-off</h2>
              <p>
                You pay to digitize a logo once. After that the stitch file is
                yours and can be sewn as many times as you like — though note a
                file is made for one specific size, so the same logo on a cap
                and on a jacket back is two files. More on that on the{" "}
                <Link href="/order/digitizing">digitizing page</Link>.
              </p>
            </div>
          </div>

          <aside className="product-aside">
            <Image
              src="/assets/img/embroidery.jpg"
              alt="A multi-head embroidery machine stitching a design"
              width={1600}
              height={901}
              className="product-aside__img"
            />
          </aside>
        </div>
      </div>
    </section>
  );
}
