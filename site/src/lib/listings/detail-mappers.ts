import type {
  CommercialStatus,
  ListingType,
  RuralPropertyType,
} from "@/types/database";
import { resolveEffectiveWhatsAppDigits } from "@/lib/contact/whatsapp-digits";
import { resolveListingPricing } from "@/lib/listings/pricing";
import {
  detailPath,
  propertyTypeLabel,
} from "./mappers";
import type { DetailListing, ListingSpecItem } from "./detail-types";
import {
  isDemoListing,
  listingDisplayTitle,
  listingLocationLabel,
} from "./listing-display";
import type { CatalogListing } from "./types";

const CONDITION_LABELS: Record<string, string> = {
  used: "Usada",
  refurbished: "Reformada",
  like_new: "Seminova",
};

export type DetailQueryRow = {
  id: string;
  slug: string;
  listing_type: ListingType;
  title: string;
  description: string | null;
  city: string;
  state: string;
  commercial_status: CommercialStatus;
  price_cents: number | null;
  discount_cents?: number | null;
  contact_override_whatsapp_digits?: string | null;
  categories: { name: string; slug: string } | null;
  machine_details:
    | {
        model: string;
        year: number;
        power_hp: number | null;
        usage_hours: number | null;
        traction: string;
        condition: string;
        extra_specs: Record<string, unknown> | null;
        brands: { name: string; slug: string } | null;
      }
    | null;
  rural_property_details:
    | {
        property_type: RuralPropertyType;
        area_hectares: number;
        region_label: string | null;
        has_water: boolean;
        has_energy: boolean;
        improvements: string;
        distance_to_city_km: number | null;
        extra_features: Record<string, unknown> | null;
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

function stripDemoSuffix(value: string | null | undefined): string | null {
  if (!value) return null;
  const cleaned = value.replace(/\s*\(demo\)\s*$/i, "").trim();
  return cleaned || null;
}

function pushSpec(
  specs: ListingSpecItem[],
  label: string,
  value: string | number | null | undefined,
) {
  if (value === null || value === undefined) return;
  const text = String(value).trim();
  if (!text) return;
  specs.push({ label, value: text });
}

function formatJsonExtras(
  raw: Record<string, unknown> | null | undefined,
): ListingSpecItem[] {
  if (!raw || typeof raw !== "object") return [];
  const items: ListingSpecItem[] = [];
  for (const [key, value] of Object.entries(raw)) {
    if (key === "seed" || key === "note") continue;
    if (value === null || value === undefined) continue;
    if (typeof value === "object") continue;
    const text = String(value).trim();
    if (!text) continue;
    const label = key
      .replace(/_/g, " ")
      .replace(/\b\w/g, (c) => c.toUpperCase());
    items.push({ label, value: text });
  }
  return items;
}

function sortPhotos(photos: DetailQueryRow["listing_photos"]) {
  if (!photos?.length) return [];
  return [...photos].sort((a, b) => {
    if (a.is_cover !== b.is_cover) return a.is_cover ? -1 : 1;
    return a.position - b.position;
  });
}

/**
 * Map a published detail row + signed photo URLs into UI model.
 * Empty values are omitted from highlights/specs.
 */
export function mapDetailListing(
  row: DetailQueryRow,
  signedByPath: Map<string, string | null>,
  companyWhatsAppDigits: string | null = null,
): DetailListing {
  const listingType = row.listing_type;
  const catalogHref =
    listingType === "machine" ? "/maquinas" : "/fazendas-sitios";
  const catalogLabel =
    listingType === "machine"
      ? "Voltar ao catálogo de máquinas"
      : "Voltar ao catálogo de imóveis";
  const whatsappDigits = resolveEffectiveWhatsAppDigits({
    override: row.contact_override_whatsapp_digits,
    companyDefault: companyWhatsAppDigits,
  });

  const sortedPhotos = sortPhotos(row.listing_photos);
  const photos = sortedPhotos.map((photo) => ({
    signedUrl: signedByPath.get(photo.storage_path) ?? null,
    alt: photo.alt_text?.trim() || row.title,
    isCover: photo.is_cover,
    position: photo.position,
  }));

  const coverPhoto = photos[0] ?? null;
  const pricing = resolveListingPricing(row.price_cents, row.discount_cents);
  const cardLike: CatalogListing = {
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
    whatsappDigits,
    cover: {
      signedUrl: coverPhoto?.signedUrl ?? null,
      alt: coverPhoto?.alt ?? row.title,
    },
    machine: null,
    rural: null,
  };

  const highlights: ListingSpecItem[] = [];
  const specs: ListingSpecItem[] = [];
  const machineRow = row.machine_details;
  const ruralRow = row.rural_property_details;

  pushSpec(highlights, "Localização", listingLocationLabel(cardLike));

  let machine: DetailListing["machine"] = null;
  let rural: DetailListing["rural"] = null;

  if (listingType === "machine" && machineRow) {
    const brandName = stripDemoSuffix(machineRow.brands?.name);
    const categoryName = stripDemoSuffix(row.categories?.name);
    const conditionLabel =
      CONDITION_LABELS[machineRow.condition] ?? machineRow.condition;
    const traction =
      machineRow.traction && machineRow.traction !== "unknown"
        ? machineRow.traction
        : null;

    machine = {
      brandName,
      model: machineRow.model?.trim() || null,
      year: machineRow.year ?? null,
      powerHp: machineRow.power_hp ?? null,
      usageHours: machineRow.usage_hours ?? null,
      traction,
      condition: conditionLabel,
    };

    pushSpec(highlights, "Categoria", categoryName);
    pushSpec(highlights, "Marca", brandName);
    pushSpec(highlights, "Modelo", machine.model);
    pushSpec(highlights, "Ano", machine.year);

    pushSpec(specs, "Categoria", categoryName);
    pushSpec(specs, "Marca", brandName);
    pushSpec(specs, "Modelo", machine.model);
    pushSpec(specs, "Ano", machine.year);
    pushSpec(
      specs,
      "Potência",
      machine.powerHp != null ? `${machine.powerHp} cv` : null,
    );
    pushSpec(
      specs,
      "Horas de uso",
      machine.usageHours != null ? String(machine.usageHours) : null,
    );
    pushSpec(specs, "Condição", machine.condition);
    pushSpec(specs, "Tração", traction);
    pushSpec(specs, "Município", row.city);
    pushSpec(specs, "UF", row.state);
    specs.push(...formatJsonExtras(machineRow.extra_specs));
  }

  if (listingType === "rural_property" && ruralRow) {
    const typeLabel = propertyTypeLabel(ruralRow.property_type);
    const improvements = ruralRow.improvements?.trim() || null;

    rural = {
      propertyType: ruralRow.property_type,
      propertyTypeLabel: typeLabel,
      areaHectares: ruralRow.area_hectares ?? null,
      regionLabel: ruralRow.region_label?.trim() || null,
      hasWater: Boolean(ruralRow.has_water),
      hasEnergy: Boolean(ruralRow.has_energy),
      improvements,
      distanceToCityKm: ruralRow.distance_to_city_km ?? null,
    };

    pushSpec(highlights, "Tipo", typeLabel);
    pushSpec(
      highlights,
      "Área",
      rural.areaHectares != null ? `${rural.areaHectares} ha` : null,
    );

    pushSpec(specs, "Tipo", typeLabel);
    pushSpec(
      specs,
      "Área total",
      rural.areaHectares != null ? `${rural.areaHectares} ha` : null,
    );
    pushSpec(specs, "Município", row.city);
    pushSpec(specs, "UF", row.state);
    pushSpec(specs, "Região", rural.regionLabel);
    if (rural.hasWater) pushSpec(specs, "Recursos hídricos", "Sim");
    if (rural.hasEnergy) pushSpec(specs, "Energia", "Sim");
    pushSpec(specs, "Benfeitorias", improvements);
    pushSpec(
      specs,
      "Distância da cidade",
      rural.distanceToCityKm != null
        ? `${rural.distanceToCityKm} km`
        : null,
    );
    specs.push(...formatJsonExtras(ruralRow.extra_features));
  }

  const description = row.description?.trim() || null;

  return {
    id: row.id,
    slug: row.slug,
    listingType,
    title: row.title,
    displayTitle: listingDisplayTitle(cardLike),
    description,
    city: row.city,
    state: row.state,
    locationLabel: listingLocationLabel(cardLike),
    commercialStatus: row.commercial_status,
    priceCents: pricing.listPriceCents,
    discountCents: pricing.discountCents,
    priceLabel: pricing.priceLabel,
    originalPriceLabel: pricing.originalPriceLabel,
    discountPercent: pricing.discountPercent,
    categoryName: stripDemoSuffix(row.categories?.name),
    categorySlug: row.categories?.slug ?? null,
    detailHref: detailPath(listingType, row.slug),
    catalogHref,
    catalogLabel,
    whatsappDigits,
    photos,
    cover: {
      signedUrl: coverPhoto?.signedUrl ?? null,
      alt: coverPhoto?.alt ?? row.title,
    },
    highlights,
    specs,
    isDemo: isDemoListing(cardLike),
    machine,
    rural,
  };
}

export function buildDetailDescription(listing: DetailListing): string {
  const bits: string[] = [];
  if (listing.listingType === "machine") {
    bits.push("Máquina agrícola");
    if (listing.machine?.brandName) bits.push(listing.machine.brandName);
    if (listing.machine?.year) bits.push(String(listing.machine.year));
  } else {
    bits.push(listing.rural?.propertyTypeLabel ?? "Imóvel rural");
    if (listing.rural?.areaHectares != null) {
      bits.push(`${listing.rural.areaHectares} ha`);
    }
  }
  if (listing.locationLabel) bits.push(listing.locationLabel);
  if (listing.priceCents != null) bits.push(listing.priceLabel);
  const base = bits.join(" · ");
  if (listing.description) {
    const short = listing.description.replace(/\s+/g, " ").trim().slice(0, 120);
    return `${base}. ${short}${listing.description.length > 120 ? "…" : ""}`;
  }
  return `${base}. Atendimento direto pelo WhatsApp.`;
}
