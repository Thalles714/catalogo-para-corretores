/**
 * Listing photo media contract — shared limits, MIME allowlist, and error codes.
 *
 * Server-only convention: import from Server Actions / Route Handlers / server
 * libs only. Do not import from Client Components (`"use client"`). The project
 * does not ship the `server-only` package; callers must keep this boundary.
 *
 * Phase 4.2 — validation + contract only (no Storage write / upload / UI).
 */

/** Bucket `listing-images` file_size_limit (bytes). Do not change the bucket. */
export const LISTING_PHOTO_MAX_BYTES = 5 * 1024 * 1024;

/**
 * Dimension limits — Phase 4.0 left exact values as an open decision (§13 / §14).
 * Conservative choices for catalog listing photos; marked for external review.
 *
 * - Min 200×200: reject icons / trackers / unusable thumbs for cards & detail.
 * - Max 8000×8000: covers high-res phone/camera stills without absurd canvases.
 * - Max 36 MP: byte cap alone does not stop decompression-bomb style sizes.
 */
export const LISTING_PHOTO_MIN_WIDTH = 200;
export const LISTING_PHOTO_MIN_HEIGHT = 200;
export const LISTING_PHOTO_MAX_WIDTH = 8000;
export const LISTING_PHOTO_MAX_HEIGHT = 8000;
export const LISTING_PHOTO_MAX_PIXELS = 36_000_000;

/**
 * Proposed alt-text limit from Phase 4.0 upload contract (§4).
 * Not enforced by image byte validation; reserved for Phase 4.3+.
 */
export const LISTING_PHOTO_ALT_TEXT_MAX_LENGTH = 180;

/**
 * Max photos per listing — Phase 4.4 explicit decision: single cap of 15
 * for both machine and rural listings (simpler UX than 12/20 split).
 * Enforced in RPC `append_listing_photo`, app upload gate, and admin UI.
 * Keep in sync with SQL `listing_photo_max_count()`.
 */
export const LISTING_PHOTO_MAX_COUNT = 15;

export const LISTING_PHOTO_ALLOWED_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export type ListingPhotoMimeType =
  (typeof LISTING_PHOTO_ALLOWED_MIME_TYPES)[number];

/** Canonical storage extensions derived from validated content (not filename). */
export const LISTING_PHOTO_EXTENSIONS = ["jpg", "png", "webp"] as const;

export type ListingPhotoExtension = (typeof LISTING_PHOTO_EXTENSIONS)[number];

export const LISTING_PHOTO_MIME_TO_EXTENSION: Record<
  ListingPhotoMimeType,
  ListingPhotoExtension
> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export const LISTING_PHOTO_VALIDATION_ERROR_CODES = [
  "EMPTY_FILE",
  "FILE_TOO_LARGE",
  "UNSUPPORTED_DECLARED_MIME",
  "UNSUPPORTED_CONTENT_TYPE",
  "MIME_MISMATCH",
  "INVALID_IMAGE",
  "TRUNCATED_IMAGE",
  "DIMENSIONS_TOO_SMALL",
  "DIMENSIONS_TOO_LARGE",
] as const;

export type ListingPhotoValidationErrorCode =
  (typeof LISTING_PHOTO_VALIDATION_ERROR_CODES)[number];

/** Safe public messages — no paths, stacks, binary, or secrets. */
export const LISTING_PHOTO_VALIDATION_MESSAGES: Record<
  ListingPhotoValidationErrorCode,
  string
> = {
  EMPTY_FILE: "O arquivo de imagem está vazio.",
  FILE_TOO_LARGE: "A imagem excede o limite de 5 MiB.",
  UNSUPPORTED_DECLARED_MIME:
    "Tipo de arquivo não permitido. Use JPEG, PNG ou WebP.",
  UNSUPPORTED_CONTENT_TYPE:
    "Conteúdo de imagem não permitido. Use JPEG, PNG ou WebP.",
  MIME_MISMATCH:
    "O tipo declarado não corresponde ao conteúdo do arquivo.",
  INVALID_IMAGE: "Arquivo de imagem inválido ou corrompido.",
  TRUNCATED_IMAGE: "Arquivo de imagem incompleto ou truncado.",
  DIMENSIONS_TOO_SMALL: `A imagem é menor que o mínimo permitido (${LISTING_PHOTO_MIN_WIDTH}×${LISTING_PHOTO_MIN_HEIGHT} pixels).`,
  DIMENSIONS_TOO_LARGE:
    "A imagem excede as dimensões máximas permitidas.",
};

export type ValidateListingPhotoInput = {
  bytes: Uint8Array;
  declaredMimeType?: string | null;
  /** Ignored for type/extension decisions — never trusted. */
  originalFileName?: string | null;
};

export type ValidatedListingPhoto = {
  mimeType: ListingPhotoMimeType;
  extension: ListingPhotoExtension;
  sizeBytes: number;
  width: number;
  height: number;
};

export type ListingPhotoValidationError = {
  code: ListingPhotoValidationErrorCode;
  message: string;
};

export type ListingPhotoValidationResult =
  | { ok: true; photo: ValidatedListingPhoto }
  | { ok: false; error: ListingPhotoValidationError };

export function isAllowedListingPhotoMime(
  mime: string,
): mime is ListingPhotoMimeType {
  return (LISTING_PHOTO_ALLOWED_MIME_TYPES as readonly string[]).includes(mime);
}

/**
 * Normalize a declared MIME for allowlist / coherence checks.
 * Strips parameters; maps the common `image/jpg` alias to `image/jpeg`.
 * Returns null when absent/blank (Phase 4.0 gap: absent → detect from content).
 */
export function normalizeDeclaredMimeType(
  declared: string | null | undefined,
): string | null {
  if (declared == null) return null;
  const raw = declared.trim().toLowerCase();
  if (!raw) return null;
  const base = raw.split(";", 1)[0]?.trim() ?? "";
  if (!base) return null;
  if (base === "image/jpg") return "image/jpeg";
  return base;
}
