import type { MetadataRoute } from "next";
import { siteConfig } from "@/lib/site-config";

export default function robots(): MetadataRoute.Robots {
  return {
    // The staff dashboard is password-protected regardless; this just keeps
    // it out of search results and crawl logs.
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/api/admin"] },
    sitemap: new URL("/sitemap.xml", siteConfig.url).toString(),
  };
}
