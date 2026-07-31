import type { MetadataRoute } from "next";
import { createClient } from "@supabase/supabase-js";
import { publicSitemapFilters } from "@/lib/listings/public-filters";
import { getSiteUrl } from "@/lib/site-url";
import type { Database } from "@/types/database";

/**
 * Public sitemap — STATUS-BEHAVIOR.md:
 * published + available|reserved only (sold / draft / archived excluded).
 * GTM / Ads LPs are out of scope until official Parts 5–6.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = getSiteUrl();
  const now = new Date();

  const entries: MetadataRoute.Sitemap = [
    {
      url: base,
      lastModified: now,
      changeFrequency: "daily",
      priority: 1,
    },
    {
      url: `${base}/maquinas`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: `${base}/fazendas-sitios`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.9,
    },
  ];

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    return entries;
  }

  const supabase = createClient<Database>(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data, error } = await supabase
    .from("listings")
    .select("slug, listing_type, updated_at")
    .eq("publication_status", publicSitemapFilters.publicationStatus)
    .in("commercial_status", [...publicSitemapFilters.commercialStatuses])
    .order("updated_at", { ascending: false })
    .limit(5000);

  if (error || !data) {
    return entries;
  }

  for (const row of data) {
    const segment =
      row.listing_type === "rural_property" ? "fazendas-sitios" : "maquinas";
    entries.push({
      url: `${base}/${segment}/${row.slug}`,
      lastModified: row.updated_at ? new Date(row.updated_at) : now,
      changeFrequency: "weekly",
      priority: 0.7,
    });
  }

  return entries;
}
