/**
 * Home Destaques (hero slots) — exclusive highlight image signing.
 *
 * Bucket `home-highlights` is independent from `listing-images` / listing_photos.
 * Never resolve highlight visuals via listing cover or gallery.
 */

import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth";

/** Keep in sync with `lib/media/home-highlight-upload.ts`. */
export const HOME_HIGHLIGHTS_BUCKET = "home-highlights";

const DEFAULT_EXPIRES_SEC = 3600;

export type HomeHighlightSignedUrlResult =
  | { ok: true; signedUrl: string; expiresIn: number; path: string }
  | {
      ok: false;
      reason: "unconfigured" | "not_found" | "forbidden" | "storage_error";
      message?: string;
    };

/**
 * Short-lived signed URL for an exclusive highlight object.
 * Public callers: only paths present on a currently public-valid slot.
 * `asAdmin`: requireAdmin() for draft/preview of any admin-visible slot path.
 */
export async function createHomeHighlightImageSignedUrl(
  storagePath: string,
  options?: { expiresIn?: number; asAdmin?: boolean },
): Promise<HomeHighlightSignedUrlResult> {
  const expiresIn = options?.expiresIn ?? DEFAULT_EXPIRES_SEC;

  if (options?.asAdmin) {
    const gate = await requireAdmin();
    if (!gate.ok) {
      return {
        ok: false,
        reason: gate.reason === "unconfigured" ? "unconfigured" : "forbidden",
      };
    }
  }

  const supabase = await createClient();

  const { data: slot, error: slotError } = await supabase
    .from("home_hero_slots")
    .select("slot, highlight_storage_path")
    .eq("highlight_storage_path", storagePath)
    .maybeSingle();

  if (slotError || !slot?.highlight_storage_path) {
    return { ok: false, reason: "not_found", message: slotError?.message };
  }

  const { data, error } = await supabase.storage
    .from(HOME_HIGHLIGHTS_BUCKET)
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
