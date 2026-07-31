import type {
  CommercialStatus,
  ListingType,
  RuralPropertyType,
} from "@/types/database";
import { resolveEffectiveWhatsAppDigits } from "@/lib/contact/whatsapp-digits";
import { resolveListingPricing } from "@/lib/listings/pricing";
import type { CatalogListing } from "./types";

const PROPERTY_TYPE_LABELS: Record<RuralPropertyType, string> = {
  farm: "Fazenda",
  homestead: "Sítio",
  smallholding: "Chácara",
  other: "Imóvel rural",
};

export function formatPriceLabel(priceCents: number | null): string {
  if (priceCents === null || priceCents === undefined) {
    return "Consulte o valor";
  }
  try {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
      maximumFractionDigits: 0,
    }).format(priceCents / 100);
  } catch {
    return "Consulte o valor";
  }
}

export function propertyTypeLabel(
  type: RuralPropertyType | null | undefined,
): string | null {
  if (!type) return null;
  return PROPERTY_TYPE_LABELS[type] ?? "Imóvel rural";
}

export function detailPath(listingType: ListingType, slug: string): string {
  return listingType === "machine"
    ? `/maquinas/${slug}`
    : `/fazendas-sitios/${slug}`;
}

/** Raw row shape returned by catalog select (nested relations). */
export type ListingQueryRow = {
  id: string;
  slug: string;
  listing_type: ListingType;
  title: string;
  city: string;
  state: string;
  commercial_status: CommercialStatus;
  price_cents: number | null;
  discount_cents?: number | null;
  is_featured?: boolean | null;
  contact_override_whatsapp_digits?: string | null;
  categories: { name: string; slug: string } | null;
  machine_details:
    | {
        model: string;
        year: number;
        power_hp: number | null;
        brands: { name: string; slug: string } | null;
      }
    | null;
  rural_property_details:
    | {
        property_type: RuralPropertyType;
        area_hectares: number;
        region_label: string | null;
      }
    | null;
  listing_photos:
    | {
        storage_path: string;
        alt_text: string;
        is_cover: boolean;
        position: number;
      }[]
    | null;
};

export function pickCoverPhoto(
  photos: ListingQueryRow["listing_photos"],
): { storage_path: string; alt_text: string } | null {
  if (!photos || photos.length === 0) return null;
  const cover = photos.find((p) => p.is_cover);
  if (cover) return { storage_path: cover.storage_path, alt_text: cover.alt_text };
  const sorted = [...photos].sort((a, b) => a.position - b.position);
  const first = sorted[0];
  return first
    ? { storage_path: first.storage_path, alt_text: first.alt_text }
    : null;
}

export function mapListingRow(
  row: ListingQueryRow,
  coverSignedUrl: string | null,
  companyWhatsAppDigits: string | null = null,
): CatalogListing {
  const listingType = row.listing_type;
  const machine = row.machine_details;
  const rural = row.rural_property_details;
  const cover = pickCoverPhoto(row.listing_photos);
  const pricing = resolveListingPricing(row.price_cents, row.discount_cents);

  return {
    id: row.id,
    slug: row.slug,
    listingType,
    title: row.title,
    city: row.city,
    state: row.state,
    commercialStatus: row.commercial_status,
    priceCents: pricing.listPriceCents,
    discountCents: pricing.discountCents,
    priceLabel: pricing.priceLabel,
    originalPriceLabel: pricing.originalPriceLabel,
    discountPercent: pricing.discountPercent,
    categoryName: row.categories?.name ?? null,
    categorySlug: row.categories?.slug ?? null,
    detailHref: detailPath(listingType, row.slug),
    whatsappDigits: resolveEffectiveWhatsAppDigits({
      override: row.contact_override_whatsapp_digits,
      companyDefault: companyWhatsAppDigits,
    }),
    cover: {
      signedUrl: coverSignedUrl,
      alt: cover?.alt_text?.trim() || row.title,
    },
    machine:
      listingType === "machine"
        ? {
            brandName: machine?.brands?.name ?? null,
            model: machine?.model ?? null,
            year: machine?.year ?? null,
            powerHp: machine?.power_hp ?? null,
          }
        : null,
    rural:
      listingType === "rural_property"
        ? {
            propertyType: rural?.property_type ?? null,
            propertyTypeLabel: propertyTypeLabel(rural?.property_type),
            areaHectares: rural?.area_hectares ?? null,
            regionLabel: rural?.region_label ?? null,
          }
        : null,
  };
}
