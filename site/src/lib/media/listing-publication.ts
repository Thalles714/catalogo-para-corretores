/**
 * Phase 4.6 — publish with SQL media gate + optional Storage cover check.
 *
 * Authority: publish_listing RPC (FOR UPDATE + version + media + status).
 * Optional pre-RPC Storage.exists on cover path closes most orphan metadata
 * cases; residual race window is documented (no distributed TX).
 */

import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import {
  mapPublishRpcReason,
  publicationError,
  type ListingPublicationError,
} from "./listing-publication-errors";
import { LISTING_IMAGES_BUCKET } from "./listing-photo-upload";
import type { Database } from "@/types/database";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type PublishListingResult =
  | {
      ok: true;
      version: number;
      photoCount: number;
      coverPhotoId: string | null;
    }
  | { ok: false; error: ListingPublicationError };

export type PublishListingDeps = {
  supabase: SupabaseClient<Database>;
  /**
   * When true (default), confirm cover object exists in Storage before RPC.
   * SQL gate remains authoritative for metadata.
   */
  confirmStorageCover?: boolean;
  /** Test seam — override Storage.exists. */
  coverObjectExists?: (storagePath: string) => Promise<boolean | null>;
};

async function defaultCoverExists(
  supabase: SupabaseClient<Database>,
  storagePath: string,
): Promise<boolean | null> {
  try {
    const { data } = await supabase.storage
      .from(LISTING_IMAGES_BUCKET)
      .exists(storagePath);
    if (data === true) return true;
    if (data === false) return false;
    return null;
  } catch {
    return null;
  }
}

/**
 * Publish a listing. Caller must already have authorized via
 * requireCatalogManager. Accepts only listingId + expectedVersion.
 */
export async function publishListingWithMediaGate(
  listingId: string,
  expectedVersion: number,
  deps: PublishListingDeps,
): Promise<PublishListingResult> {
  if (!UUID_RE.test(listingId) || !Number.isInteger(expectedVersion) || expectedVersion < 1) {
    return { ok: false, error: publicationError("VALIDATION") };
  }

  const confirmStorage = deps.confirmStorageCover !== false;

  if (confirmStorage) {
    const { data: coverRows, error: coverError } = await deps.supabase
      .from("listing_photos")
      .select("id, storage_path, is_cover, position")
      .eq("listing_id", listingId)
      .order("position", { ascending: true });

    if (coverError) {
      return { ok: false, error: publicationError("OPERATION_FAILED") };
    }

    const photos = coverRows ?? [];
    if (photos.length === 0) {
      return { ok: false, error: publicationError("PHOTO_REQUIRED") };
    }

    const covers = photos.filter((row) => row.is_cover);
    if (covers.length !== 1) {
      return { ok: false, error: publicationError("MEDIA_INCONSISTENT") };
    }

    const coverPath = covers[0]?.storage_path;
    if (!coverPath || typeof coverPath !== "string") {
      return { ok: false, error: publicationError("MEDIA_INCONSISTENT") };
    }

    const exists = deps.coverObjectExists
      ? await deps.coverObjectExists(coverPath)
      : await defaultCoverExists(deps.supabase, coverPath);

    if (exists === false) {
      return { ok: false, error: publicationError("STORAGE_OBJECT_MISSING") };
    }
    // exists === null → transient Storage probe failure: fall through to SQL gate
  }

  const { data: rows, error } = await deps.supabase.rpc("publish_listing", {
    p_listing_id: listingId,
    p_expected_version: expectedVersion,
  });

  const row = Array.isArray(rows) ? rows[0] : null;
  if (error || !row) {
    const msg = `${error?.message ?? ""} ${error?.code ?? ""}`.toLowerCase();
    if (
      msg.includes("permission") ||
      msg.includes("jwt") ||
      msg.includes("not authenticated") ||
      msg.includes("42501") ||
      error?.code === "42501"
    ) {
      return { ok: false, error: publicationError("FORBIDDEN") };
    }
    return { ok: false, error: publicationError("OPERATION_FAILED") };
  }

  if (row.ok !== true) {
    return { ok: false, error: mapPublishRpcReason(row.reason) };
  }

  return {
    ok: true,
    version: row.version as number,
    photoCount: (row.photo_count as number) ?? 0,
    coverPhotoId: (row.cover_photo_id as string | null) ?? null,
  };
}
