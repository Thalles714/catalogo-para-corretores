/**
 * Phase 4.6 — client-safe publish media readiness from elevated gallery snapshot.
 * Server/SQL remains the authority; this only drives Revisar UX.
 */

export type ListingPublishMediaReadiness =
  | "ready"
  | "photo_required"
  | "media_inconsistent";

export type PublishMediaPhotoSnapshot = {
  position: number;
  isCover: boolean;
};

/**
 * Mirror listing_media_state rules that the UI can observe without paths:
 * count > 0, exactly one cover, contiguous positions from 0.
 * Path / Storage checks stay server-side.
 */
export function getListingPublishMediaReadiness(
  photos: readonly PublishMediaPhotoSnapshot[],
): ListingPublishMediaReadiness {
  const count = photos.length;
  if (count === 0) return "photo_required";

  const coverCount = photos.filter((photo) => photo.isCover).length;
  if (coverCount !== 1) return "media_inconsistent";

  const positions = photos.map((photo) => photo.position).sort((a, b) => a - b);
  const contiguous =
    positions[0] === 0 &&
    positions[positions.length - 1] === count - 1 &&
    new Set(positions).size === count;
  if (!contiguous) return "media_inconsistent";

  return "ready";
}

export function listingPublishMediaStatusLabel(
  readiness: ListingPublishMediaReadiness,
): string {
  switch (readiness) {
    case "ready":
      return "Pronto para publicar";
    case "photo_required":
      return "Adicione pelo menos uma foto antes de publicar.";
    case "media_inconsistent":
      return "Não foi possível confirmar as fotos deste anúncio. Atualize a galeria antes de publicar.";
  }
}
