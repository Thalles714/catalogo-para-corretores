import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/site-url";

/**
 * Crawl rules for the public site.
 * Admin, login, API, and internal proof routes stay out of the index.
 */
export default function robots(): MetadataRoute.Robots {
  const base = getSiteUrl();

  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/admin",
          "/admin/",
          "/login",
          "/api/",
          "/internal/",
          "/design-system",
        ],
      },
    ],
    sitemap: `${base}/sitemap.xml`,
  };
}
