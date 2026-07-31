/**
 * Phase 4.5 — safe listing photo delete (Strategy C).
 *
 * Flow (no Postgres lock held across Storage HTTP):
 * 1. prepare_listing_photo_delete — short FOR UPDATE validate; return path
 * 2. Storage.remove(exact server path) via session client
 * 3. Confirm object absence (Storage.remove may return error:null + data:[]
 *    without proving deletion — never finalize on remove alone)
 * 4. finalize_listing_photo_delete — delete metadata, compact 0..n-1, cover
 *
 * Client may send only listingId + photoId. Never trust client storage_path.
 * Typed result never includes storagePath.
 */

import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import {
  deleteError,
  type ListingPhotoDeleteError,
} from "./listing-photo-delete-errors";
import { LISTING_IMAGES_BUCKET } from "./listing-photo-upload";
import type { Database } from "@/types/database";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type DeleteListingPhotoResult =
  | {
      ok: true;
      photoId: string;
      /** Null when unknown (e.g. alreadyDeleted from prepare without a count). Never fake 0. */
      remainingCount: number | null;
      coverPhotoId: string | null;
      alreadyDeleted: boolean;
      wasCover: boolean;
    }
  | { ok: false; error: ListingPhotoDeleteError };

export type StorageAbsenceResult = "absent" | "present" | "check_failed";

export type DeleteListingPhotoDeps = {
  supabase: SupabaseClient<Database>;
  /** Secure server log for partial failures — never print secrets/tokens. */
  logPartialFailure?: (info: {
    listingId: string;
    photoId: string;
    stage: "storage" | "storage_confirm" | "finalize";
  }) => void;
  /**
   * Test seam — override absence check. Production uses
   * {@link confirmListingPhotoStorageAbsent}.
   */
  confirmStorageAbsent?: (
    storagePath: string,
  ) => Promise<StorageAbsenceResult>;
};

function mapPrepareReason(
  reason: string | null | undefined,
): ListingPhotoDeleteError {
  switch (reason) {
    case "forbidden":
      return deleteError("FORBIDDEN");
    case "not_found":
      return deleteError("NOT_FOUND");
    case "archived":
      return deleteError("LISTING_ARCHIVED");
    case "last_published_photo":
      return deleteError("LAST_PUBLISHED_PHOTO");
    case "photo_not_in_listing":
      return deleteError("PHOTO_NOT_IN_LISTING");
    case "invalid_path":
      return deleteError("INVALID_PATH");
    case "conflict":
      return deleteError("MEDIA_CONFLICT");
    case "validation":
      return deleteError("INVALID_INPUT");
    default:
      return deleteError("OPERATION_FAILED");
  }
}

function defaultLogPartial(info: {
  listingId: string;
  photoId: string;
  stage: "storage" | "storage_confirm" | "finalize";
}): void {
  console.error(
    "[listing-photo] delete failure",
    JSON.stringify({
      listingId: info.listingId,
      photoId: info.photoId,
      stage: info.stage,
    }),
  );
}

/**
 * Prove a Storage object is gone before metadata finalize.
 *
 * Uses Storage.exists (HEAD). `remove` alone is insufficient: the JS client
 * documents `{ data: [], error: null }` even when nothing was deleted.
 */
export async function confirmListingPhotoStorageAbsent(
  supabase: SupabaseClient<Database>,
  storagePath: string,
): Promise<StorageAbsenceResult> {
  try {
    const { data } = await supabase.storage
      .from(LISTING_IMAGES_BUCKET)
      .exists(storagePath);
    if (data === false) return "absent";
    if (data === true) return "present";
    return "check_failed";
  } catch {
    return "check_failed";
  }
}

/**
 * Delete one listing photo. Caller must already have authorized via
 * requireCatalogManager (or equivalent). Never accepts storagePath from input.
 */
export async function deleteListingPhoto(
  listingId: string,
  photoId: string,
  deps: DeleteListingPhotoDeps,
): Promise<DeleteListingPhotoResult> {
  if (!UUID_RE.test(listingId) || !UUID_RE.test(photoId)) {
    return { ok: false, error: deleteError("INVALID_INPUT") };
  }

  const { data: prepareRows, error: prepareError } = await deps.supabase.rpc(
    "prepare_listing_photo_delete",
    {
      p_listing_id: listingId,
      p_photo_id: photoId,
    },
  );

  const prepare = Array.isArray(prepareRows) ? prepareRows[0] : null;
  if (prepareError || !prepare) {
    return { ok: false, error: deleteError("OPERATION_FAILED") };
  }
  if (prepare.ok !== true) {
    return { ok: false, error: mapPrepareReason(prepare.reason) };
  }

  if (prepare.already_deleted === true) {
    return {
      ok: true,
      photoId,
      // prepare returns NULL remaining_count on already_deleted — do not fake 0.
      remainingCount:
        typeof prepare.remaining_count === "number"
          ? prepare.remaining_count
          : null,
      coverPhotoId: null,
      alreadyDeleted: true,
      wasCover: false,
    };
  }

  const storagePath =
    typeof prepare.storage_path === "string" ? prepare.storage_path : "";
  if (!storagePath) {
    return { ok: false, error: deleteError("OPERATION_FAILED") };
  }

  const wasCover = prepare.was_cover === true;

  // Storage HTTP — Postgres lock from prepare is already released.
  const { error: removeError } = await deps.supabase.storage
    .from(LISTING_IMAGES_BUCKET)
    .remove([storagePath]);

  if (removeError) {
    (deps.logPartialFailure ?? defaultLogPartial)({
      listingId,
      photoId,
      stage: "storage",
    });
    return { ok: false, error: deleteError("STORAGE_DELETE_FAILED") };
  }

  const absence = deps.confirmStorageAbsent
    ? await deps.confirmStorageAbsent(storagePath)
    : await confirmListingPhotoStorageAbsent(deps.supabase, storagePath);

  if (absence !== "absent") {
    (deps.logPartialFailure ?? defaultLogPartial)({
      listingId,
      photoId,
      stage: "storage_confirm",
    });
    return { ok: false, error: deleteError("STORAGE_DELETE_FAILED") };
  }

  const { data: finalizeRows, error: finalizeError } = await deps.supabase.rpc(
    "finalize_listing_photo_delete",
    {
      p_listing_id: listingId,
      p_photo_id: photoId,
    },
  );

  const finalize = Array.isArray(finalizeRows) ? finalizeRows[0] : null;
  if (finalizeError || !finalize) {
    (deps.logPartialFailure ?? defaultLogPartial)({
      listingId,
      photoId,
      stage: "finalize",
    });
    // Object proven absent; metadata finalize failed.
    return { ok: false, error: deleteError("METADATA_DELETE_FAILED") };
  }
  if (finalize.ok !== true) {
    (deps.logPartialFailure ?? defaultLogPartial)({
      listingId,
      photoId,
      stage: "finalize",
    });
    return { ok: false, error: deleteError("METADATA_DELETE_FAILED") };
  }

  return {
    ok: true,
    photoId,
    remainingCount:
      typeof finalize.remaining_count === "number"
        ? finalize.remaining_count
        : null,
    coverPhotoId: finalize.cover_photo_id ?? null,
    alreadyDeleted: finalize.already_deleted === true,
    wasCover,
  };
}
