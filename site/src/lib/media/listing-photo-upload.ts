/**
 * Phase 4.3 — server-side listing photo upload + Storage compensation.
 *
 * Storage-first: upload object, then append_listing_photo RPC. On metadata
 * failure, delete the exact object via the official Storage API. Never treats
 * compensation failure as success. Does not trust client path/MIME/final name.
 *
 * Server-only: import from Server Actions / Node tests (with server-only stub).
 */

import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { validateListingPhoto } from "./image-validation";
import {
  LISTING_PHOTO_ALT_TEXT_MAX_LENGTH,
  LISTING_PHOTO_MAX_BYTES,
  LISTING_PHOTO_MAX_COUNT,
  LISTING_PHOTO_VALIDATION_MESSAGES,
  type ListingPhotoExtension,
  type ValidatedListingPhoto,
} from "./listing-photo-contract";
import {
  LISTING_PHOTO_UPLOAD_MESSAGES,
  uploadError,
  type ListingPhotoUploadError,
} from "./listing-photo-errors";
import type { Database } from "@/types/database";

export const LISTING_IMAGES_BUCKET = "listing-images";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type ListingPhotoUploadInput = {
  listingId: string;
  /** Browser File or Blob; declared MIME may be absent/wrong. */
  file: Blob;
  declaredMimeType?: string | null;
  originalFileName?: string | null;
  altText?: string | null;
};

export type ListingPhotoUploaded = {
  id: string;
  position: number;
  isCover: boolean;
  altText: string;
  mimeType: ValidatedListingPhoto["mimeType"];
  extension: ListingPhotoExtension;
  sizeBytes: number;
  width: number;
  height: number;
};

export type ListingPhotoUploadResult =
  | { ok: true; photo: ListingPhotoUploaded }
  | { ok: false; error: ListingPhotoUploadError };

export type ListingPhotoUploadDeps = {
  supabase: SupabaseClient<Database>;
  randomUUID?: () => string;
  /** Secure server log for orphan paths — never print secrets/tokens. */
  logCompensationFailure?: (info: {
    listingId: string;
    storagePath: string;
  }) => void;
};

export function buildListingPhotoStoragePath(
  listingId: string,
  photoId: string,
  extension: ListingPhotoExtension,
): string {
  return `${listingId}/${photoId}.${extension}`;
}

/** Mirrors 4.1 SQL `listing_photo_storage_path_is_valid` for the app layer. */
export function isListingPhotoStoragePathValid(
  listingId: string,
  storagePath: string,
): boolean {
  if (!UUID_RE.test(listingId)) return false;
  const re = new RegExp(
    `^${listingId}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\\.(jpg|jpeg|png|webp)$`,
    "i",
  );
  return re.test(storagePath);
}

function parseAltText(
  raw: string | null | undefined,
): { ok: true; value: string | null } | { ok: false } {
  if (raw == null) return { ok: true, value: null };
  const trimmed = raw.trim();
  if (!trimmed) return { ok: true, value: null };
  if (trimmed.length > LISTING_PHOTO_ALT_TEXT_MAX_LENGTH) {
    return { ok: false };
  }
  return { ok: true, value: trimmed };
}

function mapRpcReason(reason: string | null | undefined): ListingPhotoUploadError {
  switch (reason) {
    case "forbidden":
      return uploadError("FORBIDDEN");
    case "not_found":
      return uploadError("NOT_FOUND");
    case "archived":
      return uploadError("ARCHIVED");
    case "invalid_path":
      return uploadError("INVALID_PATH");
    case "conflict":
      return uploadError("CONFLICT");
    case "limit_reached":
      return uploadError("PHOTO_LIMIT_REACHED");
    case "validation":
      return uploadError("INVALID_INPUT");
    default:
      return uploadError("METADATA_INSERT_FAILED");
  }
}

/**
 * Upload one listing photo with Storage → metadata → compensation.
 * Caller must already have authorized via requireCatalogManager (or equivalent).
 */
export async function uploadListingPhoto(
  input: ListingPhotoUploadInput,
  deps: ListingPhotoUploadDeps,
): Promise<ListingPhotoUploadResult> {
  const listingId = typeof input.listingId === "string" ? input.listingId.trim() : "";
  if (!UUID_RE.test(listingId)) {
    return { ok: false, error: uploadError("INVALID_INPUT") };
  }
  if (!(input.file instanceof Blob)) {
    return { ok: false, error: uploadError("INVALID_INPUT") };
  }

  const altParsed = parseAltText(input.altText);
  if (!altParsed.ok) {
    return { ok: false, error: uploadError("INVALID_INPUT") };
  }

  // Cheap size gate before buffering (declared size is untrusted; validator rechecks).
  if (
    typeof input.file.size === "number" &&
    input.file.size > LISTING_PHOTO_MAX_BYTES
  ) {
    return {
      ok: false,
      error: {
        code: "FILE_TOO_LARGE",
        message: LISTING_PHOTO_VALIDATION_MESSAGES.FILE_TOO_LARGE,
      },
    };
  }

  const { data: listing, error: listingError } = await deps.supabase
    .from("listings")
    .select("id, publication_status, listing_type")
    .eq("id", listingId)
    .maybeSingle();

  if (listingError) {
    return { ok: false, error: uploadError("UPLOAD_FAILED") };
  }
  if (!listing) {
    return { ok: false, error: uploadError("NOT_FOUND") };
  }

  const { count: photoCount, error: countError } = await deps.supabase
    .from("listing_photos")
    .select("id", { count: "exact", head: true })
    .eq("listing_id", listingId);

  if (countError) {
    return { ok: false, error: uploadError("UPLOAD_FAILED") };
  }
  if ((photoCount ?? 0) >= LISTING_PHOTO_MAX_COUNT) {
    return { ok: false, error: uploadError("PHOTO_LIMIT_REACHED") };
  }

  const bytes = new Uint8Array(await input.file.arrayBuffer());
  const declaredMimeType =
    input.declaredMimeType ??
    (typeof (input.file as File).type === "string"
      ? (input.file as File).type
      : null);
  const originalFileName =
    input.originalFileName ??
    (typeof (input.file as File).name === "string"
      ? (input.file as File).name
      : null);

  const validated = validateListingPhoto({
    bytes,
    declaredMimeType,
    originalFileName,
  });
  if (!validated.ok) {
    return { ok: false, error: validated.error };
  }

  const photoId = deps.randomUUID
    ? deps.randomUUID()
    : crypto.randomUUID();
  const storagePath = buildListingPhotoStoragePath(
    listingId,
    photoId,
    validated.photo.extension,
  );
  if (!isListingPhotoStoragePathValid(listingId, storagePath)) {
    return { ok: false, error: uploadError("INVALID_PATH") };
  }

  const altText = altParsed.value;

  const { error: uploadErrorResult } = await deps.supabase.storage
    .from(LISTING_IMAGES_BUCKET)
    .upload(storagePath, bytes, {
      contentType: validated.photo.mimeType,
      upsert: false,
    });

  if (uploadErrorResult) {
    return { ok: false, error: uploadError("UPLOAD_FAILED") };
  }

  const { data: rpcRows, error: rpcError } = await deps.supabase.rpc(
    "append_listing_photo",
    {
      p_listing_id: listingId,
      p_photo_id: photoId,
      p_storage_path: storagePath,
      ...(altText != null ? { p_alt_text: altText } : {}),
    },
  );

  const row = Array.isArray(rpcRows) ? rpcRows[0] : null;
  if (rpcError || !row || row.ok !== true) {
    const { error: removeError } = await deps.supabase.storage
      .from(LISTING_IMAGES_BUCKET)
      .remove([storagePath]);

    if (removeError) {
      (deps.logCompensationFailure ?? defaultLogCompensationFailure)({
        listingId,
        storagePath,
      });
      return { ok: false, error: uploadError("COMPENSATION_FAILED") };
    }

    if (rpcError) {
      return { ok: false, error: uploadError("METADATA_INSERT_FAILED") };
    }
    return { ok: false, error: mapRpcReason(row?.reason) };
  }

  return {
    ok: true,
    photo: {
      id: row.photo_id as string,
      position: row.photo_position as number,
      isCover: row.is_cover as boolean,
      altText: (row.alt_text as string) ?? "",
      mimeType: validated.photo.mimeType,
      extension: validated.photo.extension,
      sizeBytes: validated.photo.sizeBytes,
      width: validated.photo.width,
      height: validated.photo.height,
    },
  };
}

function defaultLogCompensationFailure(info: {
  listingId: string;
  storagePath: string;
}): void {
  console.error(
    "[listing-photo] COMPENSATION_FAILED orphan candidate",
    JSON.stringify({
      listingId: info.listingId,
      storagePath: info.storagePath,
    }),
  );
}

/** Exported for unit tests — message table must stay secret-free. */
export function __uploadMessageFor(
  code: keyof typeof LISTING_PHOTO_UPLOAD_MESSAGES,
): string {
  return LISTING_PHOTO_UPLOAD_MESSAGES[code];
}
