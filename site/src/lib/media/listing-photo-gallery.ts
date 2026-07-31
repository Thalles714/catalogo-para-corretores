/**
 * Phase 4.4 — admin listing photo gallery load + cover/reorder helpers.
 *
 * Signed previews use the private `listing-images` bucket via short-lived
 * signed URLs (never public object URLs). TTL documented below.
 * Auth: session cookie + requireCatalogManager; no privileged service key in the browser.
 *
 * Concurrency (vs Block 3 `listings.version`):
 * Cover/reorder lock the listing row (`FOR UPDATE`) and validate the current
 * photo id set inside the RPC. They do NOT bump or check `listings.version`.
 * Form autosave continues to use Block 3 optimistic versioning independently.
 * Block 8 may unify tokens later — do not invent that here.
 *
 * Phase 4.5 delete (implemented in listing-photo-delete.ts + actions/UI):
 * Strategy C — prepare → Storage.remove → finalize; reconciler local-only.
 */

import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { LISTING_PHOTO_MAX_COUNT } from "./listing-photo-contract";
import {
  galleryError,
  type ListingPhotoGalleryError,
} from "./listing-photo-gallery-errors";
import type { Database } from "@/types/database";

/** Admin gallery signed preview TTL (seconds). Short-lived; refresh on expiry. */
export const ADMIN_LISTING_PHOTO_SIGNED_TTL_SEC = 300;

const LISTING_IMAGES_BUCKET = "listing-images";

export type AdminListingPhoto = {
  id: string;
  position: number;
  isCover: boolean;
  altText: string;
  /** Short-lived signed URL; null if signing failed (show placeholder). */
  previewUrl: string | null;
  previewExpiresIn: number;
};

export type AdminListingGallery = {
  listingId: string;
  publicationStatus: string;
  photos: AdminListingPhoto[];
  maxCount: number;
  signedUrlTtlSec: number;
};

export type LoadAdminListingGalleryResult =
  | { ok: true; gallery: AdminListingGallery }
  | { ok: false; error: ListingPhotoGalleryError };

export type SetListingPhotoCoverResult =
  | { ok: true; coverPhotoId: string }
  | { ok: false; error: ListingPhotoGalleryError };

export type ReorderListingPhotosResult =
  | { ok: true }
  | { ok: false; error: ListingPhotoGalleryError };

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function mapRpcReason(
  reason: string | null | undefined,
): ListingPhotoGalleryError {
  switch (reason) {
    case "forbidden":
      return galleryError("FORBIDDEN");
    case "not_found":
      return galleryError("NOT_FOUND");
    case "archived":
      return galleryError("ARCHIVED");
    case "conflict":
      return galleryError("MEDIA_CONFLICT");
    case "validation":
      return galleryError("INVALID_INPUT");
    default:
      return galleryError("OPERATION_FAILED");
  }
}

export async function loadAdminListingGallery(
  listingId: string,
  supabase: SupabaseClient<Database>,
): Promise<LoadAdminListingGalleryResult> {
  if (!UUID_RE.test(listingId)) {
    return { ok: false, error: galleryError("INVALID_INPUT") };
  }

  const { data: listing, error: listingError } = await supabase
    .from("listings")
    .select("id, publication_status")
    .eq("id", listingId)
    .maybeSingle();

  if (listingError) {
    return { ok: false, error: galleryError("OPERATION_FAILED") };
  }
  if (!listing) {
    return { ok: false, error: galleryError("NOT_FOUND") };
  }

  const { data: rows, error: photosError } = await supabase
    .from("listing_photos")
    .select("id, position, is_cover, alt_text, storage_path")
    .eq("listing_id", listingId)
    .order("position", { ascending: true });

  if (photosError) {
    return { ok: false, error: galleryError("OPERATION_FAILED") };
  }

  // Sign via the caller's session client (catalog manager / published RLS).
  // Never emit public object URLs; never persist signed URLs. Caller must already have
  // authorized via requireCatalogManager (actions) or admin layout (edit pages).
  const photos: AdminListingPhoto[] = await Promise.all(
    (rows ?? []).map(async (row) => {
      const { data: signed, error: signError } = await supabase.storage
        .from(LISTING_IMAGES_BUCKET)
        .createSignedUrl(row.storage_path, ADMIN_LISTING_PHOTO_SIGNED_TTL_SEC);
      return {
        id: row.id,
        position: row.position,
        isCover: row.is_cover,
        altText: row.alt_text ?? "",
        previewUrl: !signError && signed?.signedUrl ? signed.signedUrl : null,
        previewExpiresIn:
          !signError && signed?.signedUrl ? ADMIN_LISTING_PHOTO_SIGNED_TTL_SEC : 0,
      };
    }),
  );

  return {
    ok: true,
    gallery: {
      listingId: listing.id,
      publicationStatus: listing.publication_status,
      photos,
      maxCount: LISTING_PHOTO_MAX_COUNT,
      signedUrlTtlSec: ADMIN_LISTING_PHOTO_SIGNED_TTL_SEC,
    },
  };
}

export async function setListingPhotoCover(
  listingId: string,
  photoId: string,
  supabase: SupabaseClient<Database>,
): Promise<SetListingPhotoCoverResult> {
  if (!UUID_RE.test(listingId) || !UUID_RE.test(photoId)) {
    return { ok: false, error: galleryError("INVALID_INPUT") };
  }

  const { data: rpcRows, error: rpcError } = await supabase.rpc(
    "set_listing_photo_cover",
    {
      p_listing_id: listingId,
      p_photo_id: photoId,
    },
  );

  const row = Array.isArray(rpcRows) ? rpcRows[0] : null;
  if (rpcError || !row) {
    return { ok: false, error: galleryError("OPERATION_FAILED") };
  }
  if (row.ok !== true) {
    return { ok: false, error: mapRpcReason(row.reason) };
  }
  if (!row.photo_id) {
    return { ok: false, error: galleryError("OPERATION_FAILED") };
  }

  return { ok: true, coverPhotoId: row.photo_id };
}

export async function reorderListingPhotos(
  listingId: string,
  photoIds: string[],
  supabase: SupabaseClient<Database>,
): Promise<ReorderListingPhotosResult> {
  if (!UUID_RE.test(listingId)) {
    return { ok: false, error: galleryError("INVALID_INPUT") };
  }
  if (!Array.isArray(photoIds) || photoIds.length === 0) {
    return { ok: false, error: galleryError("INVALID_INPUT") };
  }
  if (photoIds.some((id) => !UUID_RE.test(id))) {
    return { ok: false, error: galleryError("INVALID_INPUT") };
  }
  if (new Set(photoIds).size !== photoIds.length) {
    return { ok: false, error: galleryError("INVALID_INPUT") };
  }

  const { data: rpcRows, error: rpcError } = await supabase.rpc(
    "reorder_listing_photos",
    {
      p_listing_id: listingId,
      p_photo_ids: photoIds,
    },
  );

  const row = Array.isArray(rpcRows) ? rpcRows[0] : null;
  if (rpcError || !row) {
    return { ok: false, error: galleryError("OPERATION_FAILED") };
  }
  if (row.ok !== true) {
    return { ok: false, error: mapRpcReason(row.reason) };
  }

  return { ok: true };
}
