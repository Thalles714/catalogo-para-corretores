import { createListingImageSignedUrl } from "@/lib/storage/signed-url";
import { LISTING_COVER_SIGNED_TTL_SEC } from "./constants";
import { pickCoverPhoto, type ListingQueryRow } from "./mappers";
import type { DetailQueryRow } from "./detail-mappers";

export type SignListingCoverOptions = {
  /**
   * Admin/catalog manager surfaces: sign drafts and archived too.
   * Public catalog must omit this (published-only).
   */
  asCatalogManager?: boolean;
};

/**
 * Sign cover (or first) photo for a listing row.
 * Public callers: published only (default).
 * Failures return null — UI uses local placeholder.
 *
 * Admin list covers must NOT use asCatalogManager here in parallel —
 * use the session Storage client from admin/queries instead (cookies gate once).
 */
export async function signListingCover(
  row: ListingQueryRow,
  options?: SignListingCoverOptions,
): Promise<string | null> {
  const cover = pickCoverPhoto(row.listing_photos);
  if (!cover) return null;

  try {
    const result = await createListingImageSignedUrl(cover.storage_path, {
      expiresIn: LISTING_COVER_SIGNED_TTL_SEC,
      asCatalogManager: options?.asCatalogManager,
    });
    return result.ok ? result.signedUrl : null;
  } catch (error) {
    if (process.env.NODE_ENV === "development") {
      console.error("[listings] cover sign failed", error);
    }
    return null;
  }
}

export async function signListingCovers(
  rows: ListingQueryRow[],
  options?: SignListingCoverOptions,
): Promise<Map<string, string | null>> {
  const map = new Map<string, string | null>();
  await Promise.all(
    rows.map(async (row) => {
      map.set(row.id, await signListingCover(row, options));
    }),
  );
  return map;
}

/**
 * Sign all gallery photos for a detail page.
 * Returns map storage_path → signedUrl|null (failed signs stay null → placeholder).
 */
export async function signListingGallery(
  photos: DetailQueryRow["listing_photos"],
): Promise<Map<string, string | null>> {
  const map = new Map<string, string | null>();
  if (!photos?.length) return map;

  await Promise.all(
    photos.map(async (photo) => {
      try {
        const result = await createListingImageSignedUrl(photo.storage_path, {
          expiresIn: LISTING_COVER_SIGNED_TTL_SEC,
        });
        map.set(photo.storage_path, result.ok ? result.signedUrl : null);
      } catch (error) {
        if (process.env.NODE_ENV === "development") {
          console.error("[listings] gallery sign failed", error);
        }
        map.set(photo.storage_path, null);
      }
    }),
  );
  return map;
}
