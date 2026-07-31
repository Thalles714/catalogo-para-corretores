import {
  machineFiltersToParams,
  ruralFiltersToParams,
} from "@/lib/listings/search-params";
import type { DetailListing } from "@/lib/listings/detail-types";

/** Catalog deep-link for “Ver mais …” from related strip. */
export function relatedCatalogMoreHref(listing: DetailListing): string {
  if (listing.listingType === "machine") {
    const params = machineFiltersToParams({
      categoria: listing.categorySlug ?? undefined,
      sort: "recent",
      page: 1,
    });
    const qs = params.toString();
    return qs ? `/maquinas?${qs}` : "/maquinas";
  }

  const params = ruralFiltersToParams({
    tipo: listing.rural?.propertyType ?? undefined,
    cidade: listing.city || undefined,
    sort: "recent",
    page: 1,
  });
  const qs = params.toString();
  return qs ? `/fazendas-sitios?${qs}` : "/fazendas-sitios";
}

export function relatedCatalogMoreLabel(listing: DetailListing): string {
  return listing.listingType === "machine"
    ? "Ver mais máquinas"
    : "Ver mais imóveis";
}
