import type {
  CommercialStatus,
  ListingType,
  RuralPropertyType,
} from "@/types/database";

/** Spec row for detail summary / definition lists — omit empties upstream. */
export type ListingSpecItem = {
  label: string;
  value: string;
};

export type ListingGalleryPhoto = {
  signedUrl: string | null;
  alt: string;
  isCover: boolean;
  position: number;
};

/** Full public detail model (Part 3). */
export type DetailListing = {
  id: string;
  slug: string;
  listingType: ListingType;
  title: string;
  /** Title without `[DEMO]` prefix for display. */
  displayTitle: string;
  description: string | null;
  city: string;
  state: string;
  locationLabel: string;
  commercialStatus: CommercialStatus;
  priceCents: number | null;
  discountCents: number;
  priceLabel: string;
  originalPriceLabel: string | null;
  discountPercent: number | null;
  categoryName: string | null;
  categorySlug: string | null;
  detailHref: string;
  catalogHref: string;
  catalogLabel: string;
  /**
   * Effective WhatsApp digits for CTAs (listing override or company default).
   * Null when no safe number exists.
   */
  whatsappDigits: string | null;
  photos: ListingGalleryPhoto[];
  cover: {
    signedUrl: string | null;
    alt: string;
  };
  /** Compact facts for the commercial summary column. */
  highlights: ListingSpecItem[];
  /** Full specification list (empty values already omitted). */
  specs: ListingSpecItem[];
  isDemo: boolean;
  machine: {
    brandName: string | null;
    model: string | null;
    year: number | null;
    powerHp: number | null;
    usageHours: number | null;
    traction: string | null;
    condition: string | null;
  } | null;
  rural: {
    propertyType: RuralPropertyType | null;
    propertyTypeLabel: string | null;
    areaHectares: number | null;
    regionLabel: string | null;
    hasWater: boolean;
    hasEnergy: boolean;
    improvements: string | null;
    distanceToCityKm: number | null;
  } | null;
};
