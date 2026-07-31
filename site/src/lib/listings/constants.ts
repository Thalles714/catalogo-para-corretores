/** Catalog / home listing constants */

export const CATALOG_PAGE_SIZE = 12;
export const HOME_FEATURED_LIMIT = 4;
export const HOME_HERO_SLIDE_LIMIT = 2;
export const HOME_RECENT_LIMIT = 9;
/** Page size for “Oportunidades recentes” load-more. */
export const HOME_RECENT_PAGE_SIZE = HOME_RECENT_LIMIT;
export const SEARCH_RESULTS_PER_GROUP = 4;
export const SEARCH_QUERY_MIN_CHARS = 2;

/** Signed URL TTL for catalog/home covers (seconds). */
export const LISTING_COVER_SIGNED_TTL_SEC = 3600;

/** Soft revalidation for public listing pages (seconds). */
export const PUBLIC_LISTINGS_REVALIDATE_SEC = 60;

export const CRECI_DISPLAY = "CRECI 0000/UF — Demonstração" as const;

// Keep in sync with contact.creci (canonical: site/src/data/contact.ts)
