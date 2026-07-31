/**
 * Admin activity for Home Destaques (home_hero_slots).
 * Append-only, small metadata — never full diffs, credentials, or file bytes.
 */

import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import type { HomeHighlightSlot } from "@/lib/media/home-highlight-upload";

export const HERO_SLOT_ACTIVITY_OPS = [
  "save_banner",
  "upload_highlight_image",
  "remove_highlight_image",
  "swap_banners",
  "update_alt_text",
  "update_schedule",
] as const;

export type HeroSlotActivityOp = (typeof HERO_SLOT_ACTIVITY_OPS)[number];

export type HeroSlotActivityMetadata = {
  op: HeroSlotActivityOp;
  slot?: HomeHighlightSlot;
};

/**
 * Record a Destaques mutation. Does not throw on RPC failure — the primary
 * write already succeeded; log and continue (same soft pattern as listings).
 */
export async function recordHeroSlotActivity(
  supabase: SupabaseClient<Database>,
  metadata: HeroSlotActivityMetadata,
): Promise<{ ok: true } | { ok: false; message: string }> {
  const { error } = await supabase.rpc("record_admin_activity", {
    p_action: "hero_slot_updated",
    p_entity_type: "home_hero_slot",
    p_metadata: metadata,
  });

  if (error) {
    console.error("[hero-activity]", error.message);
    return {
      ok: false,
      message: error.message || "Falha ao registrar histórico do destaque.",
    };
  }

  return { ok: true };
}

export type HeroSlotActivityRow = {
  id: number;
  op: string | null;
  slot: number | null;
  createdAt: string;
  actorId: string | null;
};

/** Recent Destaques events for admin surfaces (optional UI). */
export async function fetchRecentHeroSlotActivity(
  supabase: SupabaseClient<Database>,
  limit = 8,
): Promise<HeroSlotActivityRow[]> {
  const { data, error } = await supabase
    .from("admin_activity_log")
    .select("id, actor_id, metadata, created_at")
    .eq("action", "hero_slot_updated")
    .eq("entity_type", "home_hero_slot")
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error || !data) {
    if (error) console.error("[hero-activity] fetch:", error.message);
    return [];
  }

  return data.map((row) => {
    const meta =
      row.metadata && typeof row.metadata === "object" && !Array.isArray(row.metadata)
        ? (row.metadata as Record<string, unknown>)
        : {};
    const op = typeof meta.op === "string" ? meta.op : null;
    const slotRaw = meta.slot;
    const slot = slotRaw === 1 || slotRaw === 2 ? slotRaw : null;
    return {
      id: row.id,
      op,
      slot,
      createdAt: row.created_at,
      actorId: row.actor_id,
    };
  });
}

/** Leigo-facing label for activity op (admin list). */
export function heroSlotActivityLabel(op: string | null, slot: number | null): string {
  const slotSuffix = slot === 1 || slot === 2 ? ` (destaque ${slot})` : "";
  switch (op) {
    case "save_banner":
      return `Textos/layout salvos${slotSuffix}`;
    case "upload_highlight_image":
      return `Imagem enviada${slotSuffix}`;
    case "remove_highlight_image":
      return `Imagem removida${slotSuffix}`;
    case "swap_banners":
      return "Conteúdo dos dois destaques trocado";
    case "update_alt_text":
      return `Texto alternativo atualizado${slotSuffix}`;
    case "update_schedule":
      return `Agenda de vigência atualizada${slotSuffix}`;
    default:
      return `Destaque atualizado${slotSuffix}`;
  }
}
