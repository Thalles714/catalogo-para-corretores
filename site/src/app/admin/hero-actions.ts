"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import {
  removeHomeHighlightImage,
  swapHomeHighlightBanners,
  uploadHomeHighlightImageFromFormData,
  type HomeHighlightSlot,
} from "@/lib/media/home-highlight-upload";
import { recordHeroSlotActivity } from "@/lib/admin/hero-activity";
import { normalizeHeroCtaUrl } from "@/lib/listings/home-highlight-cta-url";
import {
  fromHeroDatetimeLocalValue,
} from "@/lib/listings/home-highlight-schedule";
import type { HomeHeroCtaKind, HomeHeroLayout } from "@/lib/listings/home-hero-types";
import { LISTING_PHOTO_ALT_TEXT_MAX_LENGTH } from "@/lib/media/listing-photo-contract";

export type HeroSlotActionResult =
  | { ok: true; message?: string }
  | { ok: false; message: string };

function revalidateHeroPaths() {
  revalidatePath("/");
  revalidatePath("/admin");
  revalidatePath("/admin/destaques");
}

function parseSlot(raw: number): HomeHighlightSlot | null {
  if (raw === 1 || raw === 2) return raw;
  return null;
}

const LAYOUTS: HomeHeroLayout[] = [
  "left_content",
  "right_content",
  "center_content",
];

function parseLayout(raw: string): HomeHeroLayout | null {
  return LAYOUTS.includes(raw as HomeHeroLayout)
    ? (raw as HomeHeroLayout)
    : null;
}

function trimOrNull(raw: FormDataEntryValue | null, max: number): string | null {
  if (typeof raw !== "string") return null;
  const t = raw.trim();
  if (!t) return null;
  return t.slice(0, max);
}

function parseHighlightAltText(
  raw: FormDataEntryValue | null,
): { ok: true; value: string | null } | { ok: false; message: string } {
  if (typeof raw !== "string") return { ok: true, value: null };
  const trimmed = raw.trim();
  if (!trimmed) return { ok: true, value: null };
  if (trimmed.length > LISTING_PHOTO_ALT_TEXT_MAX_LENGTH) {
    return {
      ok: false,
      message: `Texto alternativo: no máximo ${LISTING_PHOTO_ALT_TEXT_MAX_LENGTH} caracteres.`,
    };
  }
  return { ok: true, value: trimmed };
}

/**
 * Swap banner content between slot 1 and slot 2.
 * Home still opens on slot 1 — admin puts the “first” campaign in slot 1
 * (or uses this control to move the other banner into slot 1).
 */
export async function swapHeroBannerSlotsAction(): Promise<HeroSlotActionResult> {
  const gate = await requireAdmin();
  if (!gate.ok) {
    return {
      ok: false,
      message: "Somente administradores podem alterar os destaques.",
    };
  }

  const supabase = await createClient();
  const result = await swapHomeHighlightBanners({ supabase });
  if (!result.ok) {
    return { ok: false, message: result.message };
  }

  await recordHeroSlotActivity(supabase, { op: "swap_banners" });

  revalidateHeroPaths();
  return {
    ok: true,
    message:
      "Destaques trocados. A Home continua abrindo pelo Destaque 1 — confira o que ficou nele.",
  };
}

/**
 * Save independent banner content for a Destaques slot.
 * Does not touch catalog listings or listing_photos.
 * Deactivate flips is_active only — never deletes the fixed slot row.
 */
export async function saveHeroBannerAction(
  formData: FormData,
): Promise<HeroSlotActionResult> {
  const gate = await requireAdmin();
  if (!gate.ok) {
    return {
      ok: false,
      message: "Somente administradores podem alterar os destaques.",
    };
  }

  const slot = parseSlot(Number(formData.get("slot")));
  if (!slot) {
    return { ok: false, message: "Posição de destaque inválida." };
  }

  const layout = parseLayout(String(formData.get("layout") ?? ""));
  if (!layout) {
    return { ok: false, message: "Layout inválido." };
  }

  const isActive = formData.get("isActive") === "on" || formData.get("isActive") === "true";
  const eyebrow = trimOrNull(formData.get("eyebrow"), 80);
  const title = trimOrNull(formData.get("title"), 120);
  const body = trimOrNull(formData.get("body"), 280);
  const priceLabel = trimOrNull(formData.get("priceLabel"), 80);
  const ctaEnabled =
    formData.get("ctaEnabled") === "on" || formData.get("ctaEnabled") === "true";
  const ctaLabel = trimOrNull(formData.get("ctaLabel"), 40) ?? "Saiba mais";
  const ctaKindRaw = String(formData.get("ctaKind") ?? "url");
  const ctaKind: HomeHeroCtaKind | null = ctaEnabled
    ? ctaKindRaw === "company_whatsapp" || ctaKindRaw === "whatsapp"
      ? "company_whatsapp"
      : "url"
    : null;
  const ctaUrlRaw = trimOrNull(formData.get("ctaUrl"), 2048);

  if (isActive && !title) {
    return {
      ok: false,
      message: "Título é obrigatório para ativar o destaque.",
    };
  }

  let normalizedUrl: string | null = null;
  if (ctaEnabled) {
    if (!ctaLabel) {
      return { ok: false, message: "Informe o texto do botão." };
    }
    if (ctaKind === "url") {
      const normalized = normalizeHeroCtaUrl(ctaUrlRaw);
      if (!normalized.ok) {
        return { ok: false, message: normalized.message };
      }
      normalizedUrl = normalized.url;
    }
  }

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("home_hero_slots")
    .select("slot, highlight_storage_path, highlight_alt_text, starts_at, ends_at")
    .eq("slot", slot)
    .maybeSingle();

  if (isActive && title && !existing?.highlight_storage_path) {
    return {
      ok: false,
      message:
        "Envie uma imagem (lado maior mín. 640 px, lado menor mín. 360 px, máx. 3 MB) antes de ativar o destaque. Prefira formato horizontal 16:9.",
    };
  }

  const altParsed = parseHighlightAltText(formData.get("altText"));
  if (!altParsed.ok) {
    return { ok: false, message: altParsed.message };
  }

  const startsParsed = fromHeroDatetimeLocalValue(
    typeof formData.get("startsAt") === "string"
      ? String(formData.get("startsAt"))
      : "",
  );
  if (!startsParsed.ok) {
    return { ok: false, message: startsParsed.message };
  }
  const endsParsed = fromHeroDatetimeLocalValue(
    typeof formData.get("endsAt") === "string"
      ? String(formData.get("endsAt"))
      : "",
  );
  if (!endsParsed.ok) {
    return { ok: false, message: endsParsed.message };
  }

  const scheduleEnabled =
    formData.get("scheduleEnabled") === "on" ||
    formData.get("scheduleEnabled") === "true";
  const startsAt = scheduleEnabled ? startsParsed.value : null;
  const endsAt = scheduleEnabled ? endsParsed.value : null;

  if (startsAt && endsAt && Date.parse(endsAt) <= Date.parse(startsAt)) {
    return {
      ok: false,
      message: "O fim da vigência deve ser depois do início.",
    };
  }

  const payload = {
    slot,
    is_active: isActive,
    layout,
    eyebrow,
    title,
    body,
    price_label: priceLabel,
    cta_enabled: ctaEnabled,
    cta_label: ctaEnabled ? ctaLabel : null,
    cta_kind: ctaKind,
    cta_url: ctaEnabled && ctaKind === "url" ? normalizedUrl : null,
    highlight_alt_text: altParsed.value,
    starts_at: startsAt,
    ends_at: endsAt,
  };

  const { error } = existing
    ? await supabase.from("home_hero_slots").update(payload).eq("slot", slot)
    : await supabase.from("home_hero_slots").insert(payload);

  if (error) {
    return {
      ok: false,
      message: error.message || "Não foi possível salvar o destaque.",
    };
  }

  await recordHeroSlotActivity(supabase, { slot, op: "save_banner" });

  const previousAlt = existing?.highlight_alt_text?.trim() || null;
  if (previousAlt !== altParsed.value) {
    await recordHeroSlotActivity(supabase, { slot, op: "update_alt_text" });
  }

  const prevStarts = existing?.starts_at ?? null;
  const prevEnds = existing?.ends_at ?? null;
  if (prevStarts !== startsAt || prevEnds !== endsAt) {
    await recordHeroSlotActivity(supabase, { slot, op: "update_schedule" });
  }

  revalidateHeroPaths();

  const { data: saved } = await supabase
    .from("home_hero_slots")
    .select("is_active, title, highlight_storage_path, starts_at, ends_at")
    .eq("slot", slot)
    .maybeSingle();

  const complete =
    Boolean(saved?.is_active) &&
    Boolean(saved?.title?.trim()) &&
    Boolean(saved?.highlight_storage_path);

  if (!complete) {
    return {
      ok: true,
      message: "Salvo. Ative o slot e confira título e imagem para ir ao ar.",
    };
  }

  return {
    ok: true,
    message: "Destaque salvo.",
  };
}

export async function uploadHeroSlotImageAction(
  slot: number,
  formData: FormData,
): Promise<HeroSlotActionResult> {
  const gate = await requireAdmin();
  if (!gate.ok) {
    return {
      ok: false,
      message: "Somente administradores podem alterar os destaques.",
    };
  }

  const parsed = parseSlot(slot);
  if (!parsed) {
    return { ok: false, message: "Posição de destaque inválida." };
  }

  const supabase = await createClient();
  const result = await uploadHomeHighlightImageFromFormData({
    supabase,
    slot: parsed,
    formData,
  });

  if (!result.ok) {
    return { ok: false, message: result.message };
  }

  await recordHeroSlotActivity(supabase, {
    slot: parsed,
    op: "upload_highlight_image",
  });

  revalidateHeroPaths();
  return { ok: true, message: "Imagem do destaque salva." };
}

export async function removeHeroSlotImageAction(input: {
  slot: number;
}): Promise<HeroSlotActionResult> {
  const gate = await requireAdmin();
  if (!gate.ok) {
    return {
      ok: false,
      message: "Somente administradores podem alterar os destaques.",
    };
  }

  const slot = parseSlot(input.slot);
  if (!slot) {
    return { ok: false, message: "Posição de destaque inválida." };
  }

  const supabase = await createClient();
  const result = await removeHomeHighlightImage({ supabase, slot });
  if (!result.ok) {
    return { ok: false, message: result.message };
  }

  await recordHeroSlotActivity(supabase, {
    slot,
    op: "remove_highlight_image",
  });

  revalidateHeroPaths();
  return {
    ok: true,
    message: result.alreadyEmpty
      ? "Este destaque já estava sem imagem própria."
      : "Imagem removida. A Home usará o placeholder da seção.",
  };
}
