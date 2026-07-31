"use server";

import "server-only";

import { revalidatePath } from "next/cache";
import { requireCatalogManager } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import {
  LISTING_PHOTO_UPLOAD_MESSAGES,
  type ListingPhotoUploadError,
} from "@/lib/media/listing-photo-errors";
import {
  uploadListingPhoto,
  type ListingPhotoUploaded,
} from "@/lib/media/listing-photo-upload";
import {
  loadAdminListingGallery,
  reorderListingPhotos,
  setListingPhotoCover,
  type AdminListingGallery,
  type AdminListingPhoto,
} from "@/lib/media/listing-photo-gallery";
import {
  galleryError,
  type ListingPhotoGalleryError,
} from "@/lib/media/listing-photo-gallery-errors";
import {
  deleteListingPhoto,
  type DeleteListingPhotoResult,
} from "@/lib/media/listing-photo-delete";
import {
  deleteError,
  type ListingPhotoDeleteError,
} from "@/lib/media/listing-photo-delete-errors";
import type { ListingType } from "@/types/database";
import {
  assertListingExpectedVersion,
  bumpListingVersionAfterMedia,
  LISTING_VERSION_CONFLICT_MESSAGE,
} from "@/lib/listings/listing-version-conflict";

/**
 * Phase 4.3–4.5 — Server Actions for listing photo upload, gallery ops, delete.
 *
 * Chosen over Route Handlers: Block 3 admin mutations already use
 * `"use server"` + `requireCatalogManager` + typed results + `revalidatePath`.
 * Next.js docs consulted: mutating-data, forms, server-actions, revalidatePath,
 * refresh, data-security.
 *
 * Runtime: Node.js (default). Auth: session cookie only — never a privileged service key in the browser or actions.
 * Delete accepts only listingId + photoId — never client storagePath.
 * Block 8: mutating ops take expectedVersion and bump listings.version on success.
 */

export type UploadListingPhotoActionResult =
  | { ok: true; photo: ListingPhotoUploaded; listingVersion: number }
  | { ok: false; error: ListingPhotoUploadError };

export type LoadListingGalleryActionResult =
  | { ok: true; gallery: AdminListingGallery }
  | { ok: false; error: ListingPhotoGalleryError };

export type SetListingPhotoCoverActionResult =
  | {
      ok: true;
      coverPhotoId: string;
      photos: AdminListingPhoto[];
      listingVersion: number;
    }
  | { ok: false; error: ListingPhotoGalleryError };

export type ReorderListingPhotosActionResult =
  | { ok: true; photos: AdminListingPhoto[]; listingVersion: number }
  | { ok: false; error: ListingPhotoGalleryError };

export type DeleteListingPhotoActionResult =
  | {
      ok: true;
      photoId: string;
      remainingCount: number | null;
      coverPhotoId: string | null;
      alreadyDeleted: boolean;
      wasCover: boolean;
      photos: AdminListingPhoto[];
      listingVersion: number;
    }
  | { ok: false; error: ListingPhotoDeleteError };

function paths(type: ListingType) {
  return type === "machine" ? "/admin/maquinas" : "/admin/imoveis";
}

async function revalidateListingPaths(listingId: string) {
  const supabase = await createClient();
  const { data: listing } = await supabase
    .from("listings")
    .select("listing_type")
    .eq("id", listingId)
    .maybeSingle();

  if (listing?.listing_type) {
    const base = paths(listing.listing_type);
    revalidatePath(base);
    revalidatePath(`${base}/${listingId}/editar`);
    revalidatePath("/");
  }
}

function gateToGalleryError(
  reason: "unauthenticated" | "forbidden" | "unconfigured",
): ListingPhotoGalleryError {
  if (reason === "unauthenticated") return galleryError("UNAUTHENTICATED");
  if (reason === "unconfigured") return galleryError("UNCONFIGURED");
  return galleryError("FORBIDDEN");
}

function gateToDeleteError(
  reason: "unauthenticated" | "forbidden" | "unconfigured",
): ListingPhotoDeleteError {
  if (reason === "unauthenticated") return deleteError("UNAUTHENTICATED");
  if (reason === "unconfigured") return deleteError("UNCONFIGURED");
  return deleteError("FORBIDDEN");
}

export async function uploadListingPhotoAction(
  listingId: string,
  file: File,
  expectedVersion: number,
): Promise<UploadListingPhotoActionResult> {
  const access = await requireCatalogManager();
  if (!access.ok) {
    const code =
      access.reason === "unauthenticated"
        ? "UNAUTHENTICATED"
        : access.reason === "unconfigured"
          ? "UNCONFIGURED"
          : "FORBIDDEN";
    return {
      ok: false,
      error: {
        code,
        message: LISTING_PHOTO_UPLOAD_MESSAGES[code],
      },
    };
  }

  if (!(file instanceof File)) {
    return {
      ok: false,
      error: {
        code: "INVALID_INPUT",
        message: LISTING_PHOTO_UPLOAD_MESSAGES.INVALID_INPUT,
      },
    };
  }

  const supabase = await createClient();
  const versionGate = await assertListingExpectedVersion(
    supabase,
    listingId,
    expectedVersion,
  );
  if (!versionGate.ok) {
    return {
      ok: false,
      error: {
        code: "VERSION_CONFLICT",
        message: LISTING_VERSION_CONFLICT_MESSAGE,
      },
    };
  }

  const result = await uploadListingPhoto(
    {
      listingId,
      file,
      declaredMimeType: file.type || null,
      originalFileName: file.name || null,
    },
    { supabase },
  );

  if (!result.ok) {
    return result;
  }

  const bumped = await bumpListingVersionAfterMedia(
    supabase,
    listingId,
    expectedVersion,
  );
  const listingVersion = bumped.ok ? bumped.version : expectedVersion + 1;

  await supabase.rpc("record_admin_activity", {
    p_action: "listing_photo_uploaded",
    p_entity_type: "listing",
    p_entity_id: listingId,
    p_metadata: {
      photo_id: result.photo.id,
      position: result.photo.position,
      is_cover: result.photo.isCover,
    },
  });

  await revalidateListingPaths(listingId);

  // storagePath intentionally omitted from the client return.
  return { ok: true, photo: result.photo, listingVersion };
}

export async function loadListingGalleryAction(
  listingId: string,
): Promise<LoadListingGalleryActionResult> {
  const access = await requireCatalogManager();
  if (!access.ok) {
    return { ok: false, error: gateToGalleryError(access.reason) };
  }

  const supabase = await createClient();
  return loadAdminListingGallery(listingId, supabase);
}

export async function setListingPhotoCoverAction(
  listingId: string,
  photoId: string,
  expectedVersion: number,
): Promise<SetListingPhotoCoverActionResult> {
  const access = await requireCatalogManager();
  if (!access.ok) {
    return { ok: false, error: gateToGalleryError(access.reason) };
  }

  const supabase = await createClient();
  const versionGate = await assertListingExpectedVersion(
    supabase,
    listingId,
    expectedVersion,
  );
  if (!versionGate.ok) {
    return { ok: false, error: galleryError("VERSION_CONFLICT") };
  }

  const result = await setListingPhotoCover(listingId, photoId, supabase);
  if (!result.ok) {
    return result;
  }

  const bumped = await bumpListingVersionAfterMedia(
    supabase,
    listingId,
    expectedVersion,
  );
  const listingVersion = bumped.ok ? bumped.version : expectedVersion + 1;

  await supabase.rpc("record_admin_activity", {
    p_action: "listing_photo_cover_changed",
    p_entity_type: "listing",
    p_entity_id: listingId,
    p_metadata: { photo_id: result.coverPhotoId },
  });

  const gallery = await loadAdminListingGallery(listingId, supabase);
  if (!gallery.ok) {
    return {
      ok: true,
      coverPhotoId: result.coverPhotoId,
      photos: [],
      listingVersion,
    };
  }

  await revalidateListingPaths(listingId);
  return {
    ok: true,
    coverPhotoId: result.coverPhotoId,
    photos: gallery.gallery.photos,
    listingVersion,
  };
}

export async function reorderListingPhotosAction(
  listingId: string,
  photoIds: string[],
  expectedVersion: number,
): Promise<ReorderListingPhotosActionResult> {
  const access = await requireCatalogManager();
  if (!access.ok) {
    return { ok: false, error: gateToGalleryError(access.reason) };
  }

  const supabase = await createClient();
  const versionGate = await assertListingExpectedVersion(
    supabase,
    listingId,
    expectedVersion,
  );
  if (!versionGate.ok) {
    return { ok: false, error: galleryError("VERSION_CONFLICT") };
  }

  const result = await reorderListingPhotos(listingId, photoIds, supabase);
  if (!result.ok) {
    return result;
  }

  const bumped = await bumpListingVersionAfterMedia(
    supabase,
    listingId,
    expectedVersion,
  );
  const listingVersion = bumped.ok ? bumped.version : expectedVersion + 1;

  await supabase.rpc("record_admin_activity", {
    p_action: "listing_photos_reordered",
    p_entity_type: "listing",
    p_entity_id: listingId,
    p_metadata: { photo_count: photoIds.length },
  });

  const gallery = await loadAdminListingGallery(listingId, supabase);
  if (!gallery.ok) {
    return { ok: true, photos: [], listingVersion };
  }

  await revalidateListingPaths(listingId);
  return { ok: true, photos: gallery.gallery.photos, listingVersion };
}

export async function deleteListingPhotoAction(
  listingId: string,
  photoId: string,
  expectedVersion: number,
): Promise<DeleteListingPhotoActionResult> {
  const access = await requireCatalogManager();
  if (!access.ok) {
    return { ok: false, error: gateToDeleteError(access.reason) };
  }

  const supabase = await createClient();
  const versionGate = await assertListingExpectedVersion(
    supabase,
    listingId,
    expectedVersion,
  );
  if (!versionGate.ok) {
    return { ok: false, error: deleteError("VERSION_CONFLICT") };
  }

  const result: DeleteListingPhotoResult = await deleteListingPhoto(
    listingId,
    photoId,
    { supabase },
  );

  if (!result.ok) {
    if (
      result.error.code === "DELETE_PARTIAL_FAILURE" ||
      result.error.code === "METADATA_DELETE_FAILED"
    ) {
      await supabase.rpc("record_admin_activity", {
        p_action: "listing_photo_delete_partial",
        p_entity_type: "listing",
        p_entity_id: listingId,
        p_metadata: {
          photo_id: photoId,
          code: result.error.code,
        },
      });
    }
    return result;
  }

  const bumped = await bumpListingVersionAfterMedia(
    supabase,
    listingId,
    expectedVersion,
  );
  const listingVersion = bumped.ok ? bumped.version : expectedVersion + 1;

  if (!result.alreadyDeleted) {
    await supabase.rpc("record_admin_activity", {
      p_action: "listing_photo_deleted",
      p_entity_type: "listing",
      p_entity_id: listingId,
      p_metadata: {
        photo_id: result.photoId,
        was_cover: result.wasCover,
        remaining_count: result.remainingCount,
      },
    });
  }

  const gallery = await loadAdminListingGallery(listingId, supabase);
  const photos = gallery.ok ? gallery.gallery.photos : [];

  await revalidateListingPaths(listingId);
  // storagePath intentionally omitted from the client return.
  return {
    ok: true,
    photoId: result.photoId,
    remainingCount: result.remainingCount,
    coverPhotoId: result.coverPhotoId,
    alreadyDeleted: result.alreadyDeleted,
    wasCover: result.wasCover,
    photos,
    listingVersion,
  };
}
