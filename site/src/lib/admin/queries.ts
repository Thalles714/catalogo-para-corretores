import { createClient } from "@/lib/supabase/server";
import { LISTING_COVER_SIGNED_TTL_SEC } from "@/lib/listings/constants";
import {
  detailPath,
  formatPriceLabel,
  pickCoverPhoto,
  propertyTypeLabel,
  type ListingQueryRow,
} from "@/lib/listings/mappers";
import { getHomeHeroSlides } from "@/lib/listings/home-hero";
import type { Database, ListingType } from "@/types/database";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  ADMIN_PAGE_SIZE,
  type AdminDashboardStats,
  type AdminListItem,
  type AdminListResult,
  type AdminMachineFilters,
  type AdminPhotoFilter,
  type AdminPublicationStatus,
  type AdminRuralFilters,
} from "./types";

const LISTING_IMAGES_BUCKET = "listing-images";

/**
 * Sign admin list covers with the request's already-authenticated client.
 * Avoids createListingImageSignedUrl(asCatalogManager) per row — that re-enters
 * cookies()/auth gates in parallel and can break /admin in Next.js.
 */
async function signAdminListCovers(
  supabase: SupabaseClient<Database>,
  rows: AdminRawRow[],
): Promise<Map<string, string | null>> {
  const map = new Map<string, string | null>();
  await Promise.all(
    rows.map(async (row) => {
      const cover = pickCoverPhoto(row.listing_photos);
      if (!cover?.storage_path) {
        map.set(row.id, null);
        return;
      }
      try {
        const { data, error } = await supabase.storage
          .from(LISTING_IMAGES_BUCKET)
          .createSignedUrl(cover.storage_path, LISTING_COVER_SIGNED_TTL_SEC);
        map.set(row.id, !error && data?.signedUrl ? data.signedUrl : null);
      } catch {
        map.set(row.id, null);
      }
    }),
  );
  return map;
}
const ADMIN_LIST_SELECT = `
  id,
  slug,
  listing_type,
  title,
  city,
  state,
  price_cents,
  publication_status,
  commercial_status,
  is_featured,
  updated_at,
  version,
  published_at,
  created_at,
  categories ( name, slug ),
  machine_details (
    model,
    year,
    power_hp,
    brands ( name, slug )
  ),
  rural_property_details ( property_type, area_hectares, region_label ),
  listing_photos (
    storage_path,
    alt_text,
    is_cover,
    position
  )
`;

type AdminRawRow = ListingQueryRow & {
  publication_status: AdminPublicationStatus;
  is_featured: boolean | null;
  updated_at: string;
  published_at: string | null;
  version: number;
};

function rowHasPhoto(row: Pick<AdminRawRow, "listing_photos">): boolean {
  return Boolean(pickCoverPhoto(row.listing_photos));
}

function mapAdminItem(
  row: AdminRawRow,
  coverUrl: string | null,
): AdminListItem {
  const listingType = row.listing_type;
  const hasPhoto = rowHasPhoto(row);
  const cover = pickCoverPhoto(row.listing_photos);
  const brand = row.machine_details?.brands?.name;
  const model = row.machine_details?.model;
  const brandModel = [brand, model].filter(Boolean).join(" ") || null;

  return {
    id: row.id,
    slug: row.slug,
    listingType,
    title: row.title,
    city: row.city,
    state: row.state,
    priceLabel: formatPriceLabel(row.price_cents),
    publicationStatus: row.publication_status,
    commercialStatus: row.commercial_status,
    updatedAt: row.updated_at,
    version: row.version,
    publishedAt: row.published_at,
    isFeatured: Boolean(row.is_featured),
    hasPhoto,
    coverUrl: hasPhoto ? coverUrl : null,
    coverAlt: cover?.alt_text || row.title,
    publicHref: detailPath(listingType, row.slug),
    typeLabel:
      listingType === "machine"
        ? row.categories?.name ?? "Máquina"
        : propertyTypeLabel(row.rural_property_details?.property_type) ??
          "Imóvel rural",
    brandModel,
    year: row.machine_details?.year ?? null,
  };
}

type AdminOverviewListingRow = {
  id: string;
  listing_type: ListingType;
  publication_status: AdminPublicationStatus;
  commercial_status: string;
  listing_photos: { id: string }[] | null;
};

/**
 * Single source of truth for overview cards: count from the same listings
 * table the catalog uses (not a separate cache). Hero placeholders are tracked
 * separately and must not inflate product "Pendências".
 */
export async function fetchAdminDashboardStats(): Promise<AdminDashboardStats> {
  const empty: AdminDashboardStats = {
    ruralTotal: 0,
    machineTotal: 0,
    published: 0,
    drafts: 0,
    reserved: 0,
    sold: 0,
    withoutPhoto: 0,
    heroActiveCount: 0,
    heroUsingPlaceholders: false,
  };

  try {
    const supabase = await createClient();
    const [{ data, error }, heroSlides] = await Promise.all([
      supabase
        .from("listings")
        .select("id, listing_type, publication_status, commercial_status, listing_photos(id)")
        .limit(2000),
      getHomeHeroSlides(2),
    ]);

    if (error || !data) {
      console.error(
        "[admin] dashboard stats listings query failed",
        error?.message ?? "no data",
      );
      return empty;
    }

    const rows = data as unknown as AdminOverviewListingRow[];
    let ruralTotal = 0;
    let machineTotal = 0;
    let published = 0;
    let drafts = 0;
    let reserved = 0;
    let sold = 0;
    let withoutPhoto = 0;

    for (const row of rows) {
      if (row.listing_type === "rural_property") ruralTotal += 1;
      else if (row.listing_type === "machine") machineTotal += 1;

      if (row.publication_status === "published") published += 1;
      else if (row.publication_status === "draft") drafts += 1;

      if (row.commercial_status === "reserved") reserved += 1;
      else if (row.commercial_status === "sold") sold += 1;

      if (!row.listing_photos || row.listing_photos.length === 0) {
        withoutPhoto += 1;
      }
    }

    const heroActiveCount = heroSlides.filter(
      (s) => s.imageSource !== "placeholder",
    ).length;
    const heroUsingPlaceholders = heroSlides.some(
      (s) => s.imageSource === "placeholder",
    );

    return {
      ruralTotal,
      machineTotal,
      published,
      drafts,
      reserved,
      sold,
      withoutPhoto,
      heroActiveCount,
      heroUsingPlaceholders,
    };
  } catch (err) {
    console.error("[admin] dashboard stats failed", err);
    return empty;
  }
}

export async function fetchAdminRecentListings(
  limit = 8,
): Promise<AdminListItem[]> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("listings")
      .select(ADMIN_LIST_SELECT)
      .order("updated_at", { ascending: false })
      .limit(limit);
    if (error) {
      console.error("[admin] recent listings query failed", error.message);
      return [];
    }
    if (!data) return [];
    const rows = data as unknown as AdminRawRow[];
    const coverMap = await signAdminListCovers(supabase, rows);
    return rows.map((row) => mapAdminItem(row, coverMap.get(row.id) ?? null));
  } catch (err) {
    console.error("[admin] recent listings failed", err);
    return [];
  }
}

function applyPhotoFilter<T extends Pick<AdminRawRow, "listing_photos">>(
  rows: T[],
  photo: AdminPhotoFilter | undefined,
): T[] {
  if (!photo || photo === "any") return rows;
  if (photo === "with") return rows.filter(rowHasPhoto);
  return rows.filter((row) => !rowHasPhoto(row));
}

async function fetchAdminList(
  listingType: ListingType,
  filters: AdminRuralFilters | AdminMachineFilters,
): Promise<AdminListResult> {
  const page = Math.max(1, filters.page ?? 1);
  const pageSize = [25, 50, 100].includes(filters.pageSize ?? ADMIN_PAGE_SIZE)
    ? filters.pageSize ?? ADMIN_PAGE_SIZE
    : ADMIN_PAGE_SIZE;
  const photo = filters.photo ?? "any";

  try {
    const supabase = await createClient();
    let query = supabase
      .from("listings")
      .select(ADMIN_LIST_SELECT, { count: "exact" })
      .eq("listing_type", listingType)
      .order("updated_at", { ascending: false });

    if (filters.q?.trim()) {
      query = query.ilike("title", `%${filters.q.trim()}%`);
    }
    if (filters.publication && filters.publication !== "all") {
      query = query.eq("publication_status", filters.publication);
    }
    if (filters.status && filters.status !== "all") {
      query = query.eq("commercial_status", filters.status);
    }
    if (filters.city?.trim()) {
      query = query.ilike("city", `%${filters.city.trim()}%`);
    }

    // Over-fetch when photo filter needs client-side refinement
    const fetchSize = photo === "any" ? pageSize : Math.min(200, pageSize * 8);
    const from = photo === "any" ? (page - 1) * pageSize : 0;
    const to = from + fetchSize - 1;
    query = query.range(from, to);

    const { data, error, count } = await query;
    if (error) {
      if (process.env.NODE_ENV === "development") {
        console.error("[admin] list:", error.message);
      }
      return { items: [], total: 0, page, pageSize, totalPages: 0 };
    }

    let rows = (data ?? []) as unknown as AdminRawRow[];

    // Nested filters (property type / category / brand) after fetch
    if (listingType === "rural_property") {
      const f = filters as AdminRuralFilters;
      if (f.propertyType && f.propertyType !== "all") {
        rows = rows.filter(
          (r) => r.rural_property_details?.property_type === f.propertyType,
        );
      }
    } else {
      const f = filters as AdminMachineFilters;
      if (f.category?.trim()) {
        const needle = f.category.trim().toLowerCase();
        rows = rows.filter((r) =>
          r.categories?.name?.toLowerCase().includes(needle),
        );
      }
      if (f.brand?.trim()) {
        const needle = f.brand.trim().toLowerCase();
        rows = rows.filter((r) =>
          r.machine_details?.brands?.name?.toLowerCase().includes(needle),
        );
      }
    }

    rows = applyPhotoFilter(rows, photo);

    let total = count ?? rows.length;
    if (photo !== "any" || (filters as AdminRuralFilters).propertyType || (filters as AdminMachineFilters).category || (filters as AdminMachineFilters).brand) {
      // Approximate: when nested/photo filters applied, paginate in memory
      total = rows.length;
      const start = (page - 1) * pageSize;
      rows = rows.slice(start, start + pageSize);
    }

    const coverMap = await signAdminListCovers(supabase, rows);
    const items = rows.map((row) =>
      mapAdminItem(row, coverMap.get(row.id) ?? null),
    );
    const totalPages = Math.max(1, Math.ceil(total / pageSize));

    return { items, total, page, pageSize, totalPages };
  } catch (error) {
    if (process.env.NODE_ENV === "development") {
      console.error("[admin] list failed", error);
    }
    return { items: [], total: 0, page, pageSize, totalPages: 0 };
  }
}

export function fetchAdminRuralList(
  filters: AdminRuralFilters,
): Promise<AdminListResult> {
  return fetchAdminList("rural_property", filters);
}

export function fetchAdminMachineList(
  filters: AdminMachineFilters,
): Promise<AdminListResult> {
  return fetchAdminList("machine", filters);
}

/** Independent Home Destaques banners are available for admin. */
export function adminHeroSelectionAvailable(): boolean {
  return true;
}

export async function fetchAdminHeroPreview() {
  const slides = await getHomeHeroSlides(2, { asAdmin: true });
  return {
    selectionAvailable: adminHeroSelectionAvailable(),
    slides,
    usingPlaceholders: slides.some((s) => s.imageSource === "placeholder"),
    migrationNeeded: false as const,
    requiredColumns: [
      "home_hero_slots.slot",
      "home_hero_slots.title",
      "home_hero_slots.highlight_storage_path",
      "home_hero_slots.layout",
      "home_hero_slots.is_active",
    ] as const,
  };
}
