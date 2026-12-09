import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // The previous static site served every page as `/<name>.html`. Those URLs
  // are indexed and linked, so they redirect permanently to the clean routes
  // (browsers carry `#anchor` fragments across the redirect).
  async redirects() {
    return [
      { source: "/index.html", destination: "/", permanent: true },
      {
        source: "/:page(gallery|contact|quote).html",
        destination: "/:page",
        permanent: true,
      },

      // The services index, the pricing page and the about page are gone —
      // every service now carries its own description and rates. These URLs
      // are indexed, so they land somewhere useful instead of a 404. The
      // .html forms are from the original static site and are still linked.
      //
      // Temporary, like the domain move below: the content was deliberately
      // removed, but a 308 is cached hard and this site has changed shape
      // more than once. Promote to permanent once the structure settles.
      {
        source: "/:page(services|pricing|about).html",
        destination: "/:page",
        permanent: false,
      },
      { source: "/services", destination: "/", permanent: false },
      { source: "/pricing", destination: "/", permanent: false },
      { source: "/about", destination: "/contact", permanent: false },

      // The shop moved to btstudiosla.com. The old domain and the www of the
      // new one both fold into the bare new domain, carrying path and query
      // so a Stripe return URL still lands on the right page.
      //
      // Deliberately TEMPORARY (307), not permanent. A 308 is cached hard by
      // browsers and is painful to walk back; this brand has already moved
      // once, so the redirect stays reversible until the name has settled.
      // Switch `permanent` to true once it has, for the SEO benefit.
      ...["nicestitchla.com", "www.nicestitchla.com", "www.btstudiosla.com"].map(
        (host) => ({
          source: "/:path*",
          has: [{ type: "host" as const, value: host }],
          destination: "https://btstudiosla.com/:path*",
          permanent: false,
        }),
      ),
    ];
  },
};

export default nextConfig;
