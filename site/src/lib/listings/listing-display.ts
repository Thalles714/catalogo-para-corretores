import type { CatalogListing } from "./types";

/** Seed / fictício — slug `demo-*` or title `[DEMO] …`. */
export function isDemoListing(listing: CatalogListing): boolean {
  return (
    listing.slug.startsWith("demo-") || /^\s*\[DEMO\]/i.test(listing.title)
  );
}

/** Title without the `[DEMO]` prefix for readable card headlines. */
export function listingDisplayTitle(listing: CatalogListing): string {
  const cleaned = listing.title.replace(/^\s*\[DEMO\]\s*/i, "").trim();
  return cleaned || listing.title;
}

export function listingLocationLabel(listing: CatalogListing): string {
  return [listing.city, listing.state].filter(Boolean).join(", ");
}

/** Seed categories are named “Tratores (demo)” — strip for UI; DEMO mark is separate. */
export function listingCategoryLabel(
  listing: CatalogListing,
): string | undefined {
  const raw = listing.categoryName?.trim();
  if (!raw) return undefined;
  const cleaned = raw.replace(/\s*\(demo\)\s*$/i, "").trim();
  return cleaned || undefined;
}

export type ListingFact = { label: string; value: string };

/** Primary facts under location (not location itself). */
export function listingPrimaryFacts(listing: CatalogListing): ListingFact[] {
  if (listing.listingType === "machine") {
    const facts: ListingFact[] = [];
    if (listing.machine?.year != null) {
      facts.push({ label: "Ano", value: String(listing.machine.year) });
    }
    if (listing.machine?.powerHp != null) {
      facts.push({ label: "Potência", value: `${listing.machine.powerHp} cv` });
    }
    return facts;
  }

  const facts: ListingFact[] = [];
  if (listing.rural?.propertyTypeLabel) {
    facts.push({ label: "Tipo", value: listing.rural.propertyTypeLabel });
  }
  if (listing.rural?.areaHectares != null) {
    facts.push({ label: "Área", value: `${listing.rural.areaHectares} ha` });
  }
  return facts;
}
