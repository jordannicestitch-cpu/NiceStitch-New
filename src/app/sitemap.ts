import type { MetadataRoute } from "next";
import { siteConfig } from "@/lib/site-config";
import { work } from "@/lib/work";
import { stripeConfigured } from "@/lib/stripe";

export default function sitemap(): MetadataRoute.Sitemap {
  const paths = [
    "/",
    // One page per service — there is no services index or pricing page, each
    // service carries its own rates.
    "/screen-printing",
    "/embroidery",
    "/banners",
    // The gallery is listed only once it has jobs to show.
    ...(work.length > 0 ? ["/gallery"] : []),
    // Likewise /order — listing a page that only says payment is switched off
    // would be worse than not listing it.
    ...(stripeConfigured()
      ? ["/order", "/order/dtg", "/order/dtf", "/order/digitizing"]
      : []),
    "/contact",
    "/quote",
    "/terms",
    "/refunds",
    "/privacy",
  ];

  return paths.map((path) => ({
    url: new URL(path, siteConfig.url).toString(),
  }));
}
