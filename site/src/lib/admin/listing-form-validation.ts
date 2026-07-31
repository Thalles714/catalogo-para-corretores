import type { ListingFormPayload } from "@/app/admin/listing-actions";

/**
 * Mirrors the publication field requirements enforced by
 * listing_publish_validation_errors (excluding photo_required — see
 * getListingPublishMediaReadiness). The RPC remains the final authority.
 * Draft save is still allowed when photos are missing.
 */
export function getListingReviewMissing(data: ListingFormPayload): string[] {
  const missing: string[] = [];
  const rural = data.rural;
  const machine = data.machine;

  if (!data.title.trim()) missing.push("Título");
  if (!data.description.trim()) missing.push("Descrição");
  if (!data.city.trim()) missing.push("Cidade");
  if (data.state.trim().length !== 2) missing.push("UF");
  if (!data.isPriceOnRequest && data.priceCents === null) {
    missing.push("Preço ou “Consulte o valor”");
  }

  if (data.listingType === "rural_property") {
    if (!rural?.propertyType) missing.push("Tipo de imóvel");
    if (rural?.areaHectares === null || rural?.areaHectares === undefined || rural.areaHectares <= 0) {
      missing.push("Área");
    }
  } else {
    if (!data.categoryId) missing.push("Categoria");
    if (!machine?.brandId) missing.push("Marca");
    if (machine?.year === null || machine?.year === undefined) missing.push("Ano");
  }

  return missing;
}
