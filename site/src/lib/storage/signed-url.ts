import { createClient } from "@/lib/supabase/server";
import { requireAdmin, requireCatalogManager } from "@/lib/auth";

const DEFAULT_EXPIRES_SEC = 120;

export type SignedUrlResult =
  | { ok: true; signedUrl: string; expiresIn: number; path: string }
  | {
      ok: false;
      reason:
        | "unconfigured"
        | "not_found"
        | "not_public"
        | "forbidden"
        | "storage_error";
      message?: string;
    };

type PhotoRow = {
  storage_path: string;
  listing_id: string;
};

type ListingStatusRow = {
  publication_status: string;
};

/**
 * Creates a short-lived signed URL for a storage object.
 * Never use getPublicUrl() for the private `listing-images` bucket.
 *
 * - Public/catalog: omit flags — only published listings.
 * - `asAdmin`: requireAdmin() (legacy admin proofs).
 * - `asCatalogManager`: requireCatalogManager() — drafts/archived readable
 *   by editors/admins for Phase 4.4 gallery previews.
 */
export async function createListingImageSignedUrl(
  storagePath: string,
  options?: {
    expiresIn?: number;
    asAdmin?: boolean;
    asCatalogManager?: boolean;
  },
): Promise<SignedUrlResult> {
  const expiresIn = options?.expiresIn ?? DEFAULT_EXPIRES_SEC;
  const elevated = Boolean(options?.asAdmin || options?.asCatalogManager);

  if (options?.asCatalogManager) {
    const gate = await requireCatalogManager();
    if (!gate.ok) {
      return {
        ok: false,
        reason: gate.reason === "unconfigured" ? "unconfigured" : "forbidden",
      };
    }
  } else if (options?.asAdmin) {
    const gate = await requireAdmin();
    if (!gate.ok) {
      return {
        ok: false,
        reason: gate.reason === "unconfigured" ? "unconfigured" : "forbidden",
      };
    }
  }

  const supabase = await createClient();

  const { data: photoData, error: photoError } = await supabase
    .from("listing_photos")
    .select("storage_path, listing_id")
    .eq("storage_path", storagePath)
    .maybeSingle();

  const photo = photoData as PhotoRow | null;
  if (photoError || !photo) {
    return { ok: false, reason: "not_found", message: photoError?.message };
  }

  const { data: listingData, error: listingError } = await supabase
    .from("listings")
    .select("publication_status")
    .eq("id", photo.listing_id)
    .maybeSingle();

  const listing = listingData as ListingStatusRow | null;
  if (listingError || !listing) {
    return { ok: false, reason: "not_found", message: listingError?.message };
  }

  if (!elevated && listing.publication_status !== "published") {
    return { ok: false, reason: "not_public" };
  }

  const { data, error } = await supabase.storage
    .from("listing-images")
    .createSignedUrl(storagePath, expiresIn);

  if (error || !data?.signedUrl) {
    return { ok: false, reason: "storage_error", message: error?.message };
  }

  return {
    ok: true,
    signedUrl: data.signedUrl,
    expiresIn,
    path: storagePath,
  };
}
