/**
 * Block 8 — shared listing optimistic-concurrency contract.
 * Media and CRUD use the same layperson conflict copy + version bump.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

export const LISTING_VERSION_CONFLICT_MESSAGE =
  "Este anúncio foi alterado por outra pessoa. Recarregue para ver a versão atual.";

export const LISTING_VERSION_CONFLICT_TITLE =
  "Este anúncio foi alterado por outra pessoa.";

export const LISTING_VERSION_CONFLICT_HINT =
  "Recarregue para ver a versão atual. Seus dados neste formulário ficam até você decidir.";

type Client = SupabaseClient<Database>;

export async function assertListingExpectedVersion(
  supabase: Client,
  listingId: string,
  expectedVersion: number,
): Promise<
  | { ok: true; version: number }
  | { ok: false; code: "VERSION_CONFLICT"; currentVersion: number | null }
> {
  if (!Number.isInteger(expectedVersion) || expectedVersion < 1) {
    return { ok: false, code: "VERSION_CONFLICT", currentVersion: null };
  }

  const { data, error } = await supabase
    .from("listings")
    .select("version")
    .eq("id", listingId)
    .maybeSingle();

  if (error || !data) {
    return { ok: false, code: "VERSION_CONFLICT", currentVersion: null };
  }

  if (data.version !== expectedVersion) {
    return {
      ok: false,
      code: "VERSION_CONFLICT",
      currentVersion: data.version,
    };
  }

  return { ok: true, version: data.version };
}

/**
 * Bumps listings.version after a successful media mutation.
 * Explicit version++ (trigger does not double-bump when only version changes).
 */
export async function bumpListingVersionAfterMedia(
  supabase: Client,
  listingId: string,
  expectedVersion: number,
): Promise<{ ok: true; version: number } | { ok: false }> {
  const { data, error } = await supabase
    .from("listings")
    .update({ version: expectedVersion + 1 })
    .eq("id", listingId)
    .eq("version", expectedVersion)
    .select("version")
    .maybeSingle();

  if (error || !data) {
    return { ok: false };
  }

  return { ok: true, version: data.version };
}
