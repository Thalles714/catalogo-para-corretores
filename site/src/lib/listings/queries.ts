import { createClient } from "@/lib/supabase/server";
import { getCompanyWhatsAppDigits } from "@/lib/contact/company-contact";
import {
  publicCatalogFilters,
  publicDetailFilters,
} from "@/lib/listings/public-filters";
import {
  CATALOG_PAGE_SIZE,
  HOME_FEATURED_LIMIT,
  HOME_RECENT_LIMIT,
  HOME_RECENT_PAGE_SIZE,
  SEARCH_QUERY_MIN_CHARS,
  SEARCH_RESULTS_PER_GROUP,
} from "./constants";
import { mapListingRow, type ListingQueryRow } from "./mappers";
import {
  mapDetailListing,
  type DetailQueryRow,
} from "./detail-mappers";
import type { DetailListing } from "./detail-types";
import { signListingCovers, signListingGallery } from "./covers";
import {
  clampPage,
  pageCountFromTotal,
} from "./search-params";
import type {
  CatalogListing,
  CatalogPageResult,
  MachineCatalogFilters,
  RuralCatalogFilters,
} from "./types";

function buildSelect(options: {
  categoryInner?: boolean;
  machineInner?: boolean;
  brandInner?: boolean;
  ruralInner?: boolean;
}): string {
  const categories = options.categoryInner
    ? "categories!inner ( name, slug )"
    : "categories ( name, slug )";

  let machineDetails = "machine_details";
  if (options.machineInner) machineDetails = "machine_details!inner";
  const brands = options.brandInner
    ? "brands!inner ( name, slug )"
    : "brands ( name, slug )";

  const rural = options.ruralInner
    ? "rural_property_details!inner ( property_type, area_hectares, region_label )"
    : "rural_property_details ( property_type, area_hectares, region_label )";

  return `
  id,
  slug,
  listing_type,
  title,
  city,
  state,
  commercial_status,
  price_cents,
  discount_cents,
  is_featured,
  published_at,
  created_at,
  contact_override_whatsapp_digits,
  ${categories},
  ${machineDetails} (
    model,
    year,
    power_hp,
    ${brands}
  ),
  ${rural},
  listing_photos (
    storage_path,
    alt_text,
    is_cover,
    position
  )
`;
}

function logQueryError(context: string, error: { message: string } | null) {
  if (!error) return;
  if (process.env.NODE_ENV === "development") {
    console.error(`[listings] ${context}:`, error.message);
  }
}

async function mapRowsWithCovers(
  rows: ListingQueryRow[],
): Promise<CatalogListing[]> {
  const covers = await signListingCovers(rows);
  const companyWhatsAppDigits = await getCompanyWhatsAppDigits();
  return rows.map((row) =>
    mapListingRow(row, covers.get(row.id) ?? null, companyWhatsAppDigits),
  );
}

function emptyPage(
  page: number,
  pageSize: number,
  error = false,
): CatalogPageResult {
  return { items: [], total: 0, page, pageSize, pageCount: 0, error };
}

export async function fetchFeaturedListings(
  listingType: "machine" | "rural_property",
  limit = HOME_FEATURED_LIMIT,
): Promise<CatalogListing[]> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("listings")
      .select(buildSelect({}))
      .eq("listing_type", listingType)
      .eq("publication_status", publicCatalogFilters.publicationStatus)
      .in("commercial_status", [...publicCatalogFilters.commercialStatuses])
      .eq("is_featured", true)
      .order("published_at", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false })
      .limit(limit);

    logQueryError(`featured ${listingType}`, error);
    if (error || !data) return [];

    return mapRowsWithCovers(data as unknown as ListingQueryRow[]);
  } catch (error) {
    if (process.env.NODE_ENV === "development") {
      console.error("[listings] featured failed", error);
    }
    return [];
  }
}

export async function fetchMachineCatalog(
  filters: MachineCatalogFilters,
): Promise<CatalogPageResult> {
  try {
    const needsCategory = Boolean(filters.categoria);
    const needsYear =
      filters.ano_min !== undefined || filters.ano_max !== undefined;
    const needsBrand = Boolean(filters.marca);
    const needsMachine = needsYear || needsBrand;

    const supabase = await createClient();
    let query = supabase
      .from("listings")
      .select(
        buildSelect({
          categoryInner: needsCategory,
          machineInner: needsMachine,
          brandInner: needsBrand,
        }),
        { count: "exact" },
      )
      .eq("listing_type", "machine")
      .eq("publication_status", publicCatalogFilters.publicationStatus);

    if (filters.status) {
      query = query.eq("commercial_status", filters.status);
    } else {
      query = query.in("commercial_status", [
        ...publicCatalogFilters.commercialStatuses,
      ]);
    }

    if (filters.cidade) {
      query = query.ilike("city", `%${filters.cidade}%`);
    }
    if (filters.categoria) {
      query = query.eq("categories.slug", filters.categoria);
    }
    if (filters.marca) {
      query = query.eq("machine_details.brands.slug", filters.marca);
    }
    if (filters.ano_min !== undefined) {
      query = query.gte("machine_details.year", filters.ano_min);
    }
    if (filters.ano_max !== undefined) {
      query = query.lte("machine_details.year", filters.ano_max);
    }

    switch (filters.sort) {
      case "price_asc":
        query = query
          .order("price_cents", { ascending: true, nullsFirst: false })
          .order("published_at", { ascending: false, nullsFirst: false });
        break;
      case "price_desc":
        query = query
          .order("price_cents", { ascending: false, nullsFirst: false })
          .order("published_at", { ascending: false, nullsFirst: false });
        break;
      case "year_desc":
      case "year_asc":
        // Nested order is unreliable across PostgREST versions — sort by published then refine client-side for page.
        query = query
          .order("published_at", { ascending: false, nullsFirst: false })
          .order("created_at", { ascending: false });
        break;
      default:
        query = query
          .order("published_at", { ascending: false, nullsFirst: false })
          .order("created_at", { ascending: false });
    }

    const pageSize = CATALOG_PAGE_SIZE;
    const from = (filters.page - 1) * pageSize;
    const to = from + pageSize - 1;

    const { data, error, count } = await query.range(from, to);
    logQueryError("machine catalog", error);

    if (error) {
      return emptyPage(filters.page, pageSize, true);
    }

    const total = count ?? 0;
    const pageCount = pageCountFromTotal(total, pageSize);
    const page = clampPage(filters.page, Math.max(pageCount, 1));

    if (page !== filters.page && total > 0) {
      return fetchMachineCatalog({ ...filters, page });
    }

    let rows = (data ?? []) as unknown as ListingQueryRow[];

    if (filters.sort === "year_desc" || filters.sort === "year_asc") {
      const dir = filters.sort === "year_desc" ? -1 : 1;
      rows = [...rows].sort((a, b) => {
        const ya = a.machine_details?.year ?? 0;
        const yb = b.machine_details?.year ?? 0;
        return (ya - yb) * dir;
      });
    }

    const items = await mapRowsWithCovers(rows);
    return { items, total, page, pageSize, pageCount };
  } catch (error) {
    if (process.env.NODE_ENV === "development") {
      console.error("[listings] machine catalog failed", error);
    }
    return emptyPage(filters.page, CATALOG_PAGE_SIZE, true);
  }
}

export async function fetchRuralCatalog(
  filters: RuralCatalogFilters,
): Promise<CatalogPageResult> {
  try {
    const needsRural =
      Boolean(filters.tipo) ||
      filters.area_min !== undefined ||
      filters.area_max !== undefined;

    const supabase = await createClient();
    let query = supabase
      .from("listings")
      .select(buildSelect({ ruralInner: needsRural }), { count: "exact" })
      .eq("listing_type", "rural_property")
      .eq("publication_status", publicCatalogFilters.publicationStatus);

    if (filters.status) {
      query = query.eq("commercial_status", filters.status);
    } else {
      query = query.in("commercial_status", [
        ...publicCatalogFilters.commercialStatuses,
      ]);
    }

    if (filters.cidade) {
      query = query.ilike("city", `%${filters.cidade}%`);
    }
    if (filters.tipo) {
      query = query.eq("rural_property_details.property_type", filters.tipo);
    }
    if (filters.area_min !== undefined) {
      query = query.gte(
        "rural_property_details.area_hectares",
        filters.area_min,
      );
    }
    if (filters.area_max !== undefined) {
      query = query.lte(
        "rural_property_details.area_hectares",
        filters.area_max,
      );
    }
    if (filters.preco_min !== undefined) {
      query = query.gte("price_cents", filters.preco_min * 100);
    }
    if (filters.preco_max !== undefined) {
      query = query.lte("price_cents", filters.preco_max * 100);
    }

    switch (filters.sort) {
      case "price_asc":
        query = query
          .order("price_cents", { ascending: true, nullsFirst: false })
          .order("published_at", { ascending: false, nullsFirst: false });
        break;
      case "price_desc":
        query = query
          .order("price_cents", { ascending: false, nullsFirst: false })
          .order("published_at", { ascending: false, nullsFirst: false });
        break;
      case "area_desc":
      case "area_asc":
        query = query
          .order("published_at", { ascending: false, nullsFirst: false })
          .order("created_at", { ascending: false });
        break;
      default:
        query = query
          .order("published_at", { ascending: false, nullsFirst: false })
          .order("created_at", { ascending: false });
    }

    const pageSize = CATALOG_PAGE_SIZE;
    const from = (filters.page - 1) * pageSize;
    const to = from + pageSize - 1;

    const { data, error, count } = await query.range(from, to);
    logQueryError("rural catalog", error);

    if (error) {
      return emptyPage(filters.page, pageSize, true);
    }

    const total = count ?? 0;
    const pageCount = pageCountFromTotal(total, pageSize);
    const page = clampPage(filters.page, Math.max(pageCount, 1));

    if (page !== filters.page && total > 0) {
      return fetchRuralCatalog({ ...filters, page });
    }

    let rows = (data ?? []) as unknown as ListingQueryRow[];

    if (filters.sort === "area_desc" || filters.sort === "area_asc") {
      const dir = filters.sort === "area_desc" ? -1 : 1;
      rows = [...rows].sort((a, b) => {
        const aa = a.rural_property_details?.area_hectares ?? 0;
        const ab = b.rural_property_details?.area_hectares ?? 0;
        return (aa - ab) * dir;
      });
    }

    const items = await mapRowsWithCovers(rows);
    return { items, total, page, pageSize, pageCount };
  } catch (error) {
    if (process.env.NODE_ENV === "development") {
      console.error("[listings] rural catalog failed", error);
    }
    return emptyPage(filters.page, CATALOG_PAGE_SIZE, true);
  }
}

export async function fetchFilterOptions(
  listingType: "machine" | "rural_property",
) {
  try {
    const supabase = await createClient();
    if (listingType === "machine") {
      const [categories, brands] = await Promise.all([
        supabase
          .from("categories")
          .select("slug, name")
          .eq("listing_type", "machine")
          .eq("is_active", true)
          .order("sort_order"),
        supabase
          .from("brands")
          .select("slug, name")
          .eq("is_active", true)
          .order("name"),
      ]);
      return {
        categories: (categories.data ?? []) as { slug: string; name: string }[],
        brands: (brands.data ?? []) as { slug: string; name: string }[],
      };
    }

    const { data } = await supabase
      .from("categories")
      .select("slug, name")
      .eq("listing_type", "rural_property")
      .eq("is_active", true)
      .order("sort_order");

    return {
      categories: (data ?? []) as { slug: string; name: string }[],
      brands: [] as { slug: string; name: string }[],
    };
  } catch {
    return {
      categories: [] as { slug: string; name: string }[],
      brands: [] as { slug: string; name: string }[],
    };
  }
}

/**
 * Public stub/detail gate: only `published` rows (RLS + explicit filter).
 * Draft/archived return null → caller should `notFound()`.
 */
export async function fetchPublishedListingMeta(
  slug: string,
  listingType: "machine" | "rural_property",
): Promise<{ id: string; slug: string; title: string } | null> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("listings")
      .select("id, slug, title")
      .eq("slug", slug)
      .eq("listing_type", listingType)
      .eq("publication_status", publicCatalogFilters.publicationStatus)
      .maybeSingle();

    logQueryError(`stub meta ${listingType}`, error);
    if (error || !data) return null;

    const row = data as { id: string; slug: string; title: string };
    return { id: row.id, slug: row.slug, title: row.title };
  } catch (error) {
    if (process.env.NODE_ENV === "development") {
      console.error("[listings] stub meta failed", error);
    }
    return null;
  }
}

const DETAIL_SELECT = `
  id,
  slug,
  listing_type,
  title,
  description,
  city,
  state,
  commercial_status,
  price_cents,
  discount_cents,
  contact_override_whatsapp_digits,
  categories ( name, slug ),
  machine_details (
    model,
    year,
    power_hp,
    usage_hours,
    traction,
    condition,
    extra_specs,
    brands ( name, slug )
  ),
  rural_property_details (
    property_type,
    area_hectares,
    region_label,
    has_water,
    has_energy,
    improvements,
    distance_to_city_km,
    extra_features
  ),
  listing_photos (
    storage_path,
    alt_text,
    is_cover,
    position
  )
`;

/**
 * Full public detail — published only (sold allowed). Draft/archived → null.
 */
export async function fetchPublishedListingDetail(
  slug: string,
  listingType: "machine" | "rural_property",
): Promise<DetailListing | null> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("listings")
      .select(DETAIL_SELECT)
      .eq("slug", slug)
      .eq("listing_type", listingType)
      .eq("publication_status", publicDetailFilters.publicationStatus)
      .maybeSingle();

    logQueryError(`detail ${listingType}`, error);
    if (error || !data) return null;

    const row = data as unknown as DetailQueryRow;
    const signed = await signListingGallery(row.listing_photos);
    const companyWhatsAppDigits = await getCompanyWhatsAppDigits();
    return mapDetailListing(row, signed, companyWhatsAppDigits);
  } catch (error) {
    if (process.env.NODE_ENV === "development") {
      console.error("[listings] detail failed", error);
    }
    return null;
  }
}

/**
 * Related catalog cards — same segment, exclude self, public catalog statuses.
 * Prefer same category (machine) or property type / city (rural), then fill
 * with other public listings of the same listing_type up to `limit`.
 */
export async function fetchRelatedListings(
  listing: DetailListing,
  limit = 3,
): Promise<CatalogListing[]> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("listings")
      .select(buildSelect({}))
      .eq("listing_type", listing.listingType)
      .eq("publication_status", publicCatalogFilters.publicationStatus)
      .in("commercial_status", [...publicCatalogFilters.commercialStatuses])
      .neq("id", listing.id)
      .order("published_at", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false })
      .limit(Math.max(limit * 6, 18));

    logQueryError(`related ${listing.listingType}`, error);
    if (error || !data) return [];

    let rows = data as unknown as ListingQueryRow[];

    if (listing.listingType === "machine") {
      const preferredSlug = listing.categorySlug;
      if (preferredSlug) {
        const preferred: ListingQueryRow[] = [];
        const rest: ListingQueryRow[] = [];
        for (const row of rows) {
          if (row.categories?.slug === preferredSlug) preferred.push(row);
          else rest.push(row);
        }
        rows = [...preferred, ...rest];
      }
    } else {
      const type = listing.rural?.propertyType;
      const city = listing.city;
      const scored = rows
        .map((row) => {
          let score = 0;
          if (type && row.rural_property_details?.property_type === type) {
            score += 2;
          }
          if (city && row.city === city) score += 1;
          return { row, score };
        })
        .sort((a, b) => b.score - a.score);
      rows = scored.map((s) => s.row);
    }

    const mapped = await mapRowsWithCovers(rows.slice(0, limit));
    return mapped;
  } catch (error) {
    if (process.env.NODE_ENV === "development") {
      console.error("[listings] related failed", error);
    }
    return [];
  }
}

/** Home Destaques — own highlight image → placeholder (never listing_photos). */
export { getHomeHeroSlides } from "./home-hero";
export type { HomeHeroSlide } from "./home-hero";

/** Recent public listings for home merchandising strip (paginated). */
export async function fetchRecentListingsPage(
  offset = 0,
  pageSize = HOME_RECENT_PAGE_SIZE,
): Promise<{ items: CatalogListing[]; hasMore: boolean }> {
  const safeOffset = Math.max(0, Math.floor(offset));
  const safePage = Math.min(Math.max(1, Math.floor(pageSize)), 36);
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("listings")
      .select(buildSelect({}))
      .eq("publication_status", publicCatalogFilters.publicationStatus)
      .in("commercial_status", [...publicCatalogFilters.commercialStatuses])
      .order("published_at", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false })
      .range(safeOffset, safeOffset + safePage);

    logQueryError("recent listings", error);
    if (error || !data) return { items: [], hasMore: false };

    const rows = data as unknown as ListingQueryRow[];
    const hasMore = rows.length > safePage;
    const pageRows = hasMore ? rows.slice(0, safePage) : rows;
    return {
      items: await mapRowsWithCovers(pageRows),
      hasMore,
    };
  } catch (error) {
    if (process.env.NODE_ENV === "development") {
      console.error("[listings] recent failed", error);
    }
    return { items: [], hasMore: false };
  }
}

/** Recent public listings for home merchandising strip. */
export async function fetchRecentListings(
  limit = HOME_RECENT_LIMIT,
): Promise<CatalogListing[]> {
  const { items } = await fetchRecentListingsPage(0, limit);
  return items;
}

export type PublicSearchResult = {
  rural: CatalogListing[];
  machines: CatalogListing[];
};

function listingMatchesQuery(listing: CatalogListing, needle: string): boolean {
  const parts = [
    listing.title,
    listing.city,
    listing.state,
    listing.categoryName,
    listing.machine?.brandName,
    listing.machine?.model,
    listing.rural?.propertyTypeLabel,
    listing.rural?.regionLabel,
  ];
  const hay = parts.filter(Boolean).join(" ").toLowerCase();
  return hay.includes(needle);
}

/**
 * Predictive catalog search — anon client + RLS only.
 * Matches title, brand, model, city, type/category labels in-memory after a
 * bounded public fetch (small catalog; safe for Part 4).
 */
export async function searchPublicListings(
  rawQuery: string,
  perGroup = SEARCH_RESULTS_PER_GROUP,
): Promise<PublicSearchResult> {
  const q = rawQuery.trim();
  if (q.length < SEARCH_QUERY_MIN_CHARS) {
    return { rural: [], machines: [] };
  }

  try {
    const safe = q.replace(/[%_,]/g, " ").replace(/\s+/g, " ").trim();
    if (safe.length < SEARCH_QUERY_MIN_CHARS) {
      return { rural: [], machines: [] };
    }

    const supabase = await createClient();
    const pattern = `%${safe}%`;
    const { data, error } = await supabase
      .from("listings")
      .select(buildSelect({}))
      .eq("publication_status", publicCatalogFilters.publicationStatus)
      .in("commercial_status", [...publicCatalogFilters.commercialStatuses])
      .or(`title.ilike.${pattern},city.ilike.${pattern}`)
      .order("published_at", { ascending: false, nullsFirst: false })
      .limit(48);

    logQueryError("search", error);

    let rows = (data as unknown as ListingQueryRow[]) ?? [];

    // Broaden when title/city OR returns thin — fetch recent pool and filter.
    if (rows.length < perGroup * 2) {
      const { data: pool, error: poolError } = await supabase
        .from("listings")
        .select(buildSelect({}))
        .eq("publication_status", publicCatalogFilters.publicationStatus)
        .in("commercial_status", [...publicCatalogFilters.commercialStatuses])
        .order("published_at", { ascending: false, nullsFirst: false })
        .limit(60);
      logQueryError("search pool", poolError);
      if (pool) {
        const byId = new Map(rows.map((r) => [r.id, r]));
        for (const row of pool as unknown as ListingQueryRow[]) {
          byId.set(row.id, row);
        }
        rows = [...byId.values()];
      }
    }

    const mapped = await mapRowsWithCovers(rows);
    const needle = q.toLowerCase();
    const matched = mapped.filter((item) => listingMatchesQuery(item, needle));

    return {
      rural: matched
        .filter((i) => i.listingType === "rural_property")
        .slice(0, perGroup),
      machines: matched
        .filter((i) => i.listingType === "machine")
        .slice(0, perGroup),
    };
  } catch (error) {
    if (process.env.NODE_ENV === "development") {
      console.error("[listings] search failed", error);
    }
    return { rural: [], machines: [] };
  }
}
