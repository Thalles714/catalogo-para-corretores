/**
 * Public query filters for listings — app layer (not RLS).
 * RLS allows all `published` rows (including sold) so detail URLs work.
 * Catalog / sitemap must apply these filters in queries.
 *
 * See docs/STATUS-BEHAVIOR.md
 */

export const PUBLIC_LISTING_PUBLICATION = "published" as const;

/** Main catalog / home / LP grids */
export const PUBLIC_CATALOG_COMMERCIAL = ["available", "reserved"] as const;

/** Future sitemap — published and not sold */
export const PUBLIC_SITEMAP_COMMERCIAL = ["available", "reserved"] as const;

export type ListingRow = {
  id: string;
  slug: string;
  publication_status: string;
  commercial_status: string;
};

export function isVisibleInPublicCatalog(row: Pick<ListingRow, "publication_status" | "commercial_status">): boolean {
  return (
    row.publication_status === PUBLIC_LISTING_PUBLICATION &&
    (PUBLIC_CATALOG_COMMERCIAL as readonly string[]).includes(row.commercial_status)
  );
}

export function isVisibleOnPublicDetail(row: Pick<ListingRow, "publication_status">): boolean {
  return row.publication_status === PUBLIC_LISTING_PUBLICATION;
}

export function isVisibleInSitemap(row: Pick<ListingRow, "publication_status" | "commercial_status">): boolean {
  return (
    row.publication_status === PUBLIC_LISTING_PUBLICATION &&
    (PUBLIC_SITEMAP_COMMERCIAL as readonly string[]).includes(row.commercial_status)
  );
}

/**
 * PostgREST filter fragments for Supabase `.eq` / `.in` chains.
 * Example:
 *   .eq('publication_status', publicCatalogFilters.publicationStatus)
 *   .in('commercial_status', [...publicCatalogFilters.commercialStatuses])
 */
export const publicCatalogFilters = {
  publicationStatus: PUBLIC_LISTING_PUBLICATION,
  commercialStatuses: PUBLIC_CATALOG_COMMERCIAL,
} as const;

export const publicDetailFilters = {
  publicationStatus: PUBLIC_LISTING_PUBLICATION,
} as const;

export const publicSitemapFilters = {
  publicationStatus: PUBLIC_LISTING_PUBLICATION,
  commercialStatuses: PUBLIC_SITEMAP_COMMERCIAL,
} as const;
