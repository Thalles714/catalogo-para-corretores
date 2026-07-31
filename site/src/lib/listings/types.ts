import type {
  CommercialStatus,
  ListingType,
  RuralPropertyType,
} from "@/types/database";

/** UI-facing listing card model (no raw Supabase shapes). */
export type CatalogListing = {
  id: string;
  slug: string;
  listingType: ListingType;
  title: string;
  city: string;
  state: string;
  commercialStatus: CommercialStatus;
  /** List / original price in cents. */
  priceCents: number | null;
  /** Discount amount in cents off priceCents. */
  discountCents: number;
  /** Current price label (after discount when set). */
  priceLabel: string;
  /** Struck-through original when discount applies. */
  originalPriceLabel: string | null;
  /** Rounded discount percent, e.g. 10 for -10%. */
  discountPercent: number | null;
  categoryName: string | null;
  categorySlug: string | null;
  /** Absolute or same-origin path for detail (Part 3). */
  detailHref: string;
  /**
   * Effective WhatsApp digits for CTAs (listing override or company default).
   * Null when no safe number exists — never build a broken wa.me URL.
   */
  whatsappDigits: string | null;
  cover: {
    signedUrl: string | null;
    alt: string;
  };
  machine: {
    brandName: string | null;
    model: string | null;
    year: number | null;
    powerHp: number | null;
  } | null;
  rural: {
    propertyType: RuralPropertyType | null;
    propertyTypeLabel: string | null;
    areaHectares: number | null;
    regionLabel: string | null;
  } | null;
};

export type CatalogPageResult = {
  items: CatalogListing[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
  /** True when the server query failed (safe for UI — no internals). */
  error?: boolean;
};

export type MachineSort =
  | "recent"
  | "year_desc"
  | "year_asc"
  | "price_asc"
  | "price_desc";

export type RuralSort = "recent" | "price_asc" | "price_desc" | "area_desc" | "area_asc";

export type MachineCatalogFilters = {
  categoria?: string;
  marca?: string;
  status?: "available" | "reserved";
  ano_min?: number;
  ano_max?: number;
  cidade?: string;
  sort: MachineSort;
  page: number;
};

export type RuralCatalogFilters = {
  tipo?: RuralPropertyType;
  area_min?: number;
  area_max?: number;
  cidade?: string;
  status?: "available" | "reserved";
  preco_min?: number;
  preco_max?: number;
  sort: RuralSort;
  page: number;
};
