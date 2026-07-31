/**
 * Pure Home Destaques mapping — DB row → public/admin slide.
 * Kept free of Supabase/Next so isolation tests can assert field continuity.
 */

import {
  isHomeHighlightBannerComplete,
  resolveHomeHighlightImage,
} from "./home-highlight-image";
import {
  isHomeHighlightBannerOnAir,
  resolveHeroScheduleStatus,
  type HeroScheduleStatus,
} from "./home-highlight-schedule";
import {
  isValidWhatsAppDigits,
  normalizeWhatsAppDigits,
} from "../contact/whatsapp-digits";
import {
  slotToSegment,
  type HomeHeroCtaKind,
  type HomeHeroLayout,
  type HomeHeroSlide,
} from "./home-hero-types";

export type HeroSlotRow = {
  slot: 1 | 2;
  is_active: boolean;
  layout: HomeHeroLayout;
  eyebrow: string | null;
  title: string | null;
  body: string | null;
  price_label: string | null;
  cta_enabled: boolean;
  cta_label: string | null;
  cta_kind: HomeHeroCtaKind | null;
  cta_url: string | null;
  highlight_storage_path: string | null;
  highlight_alt_text: string | null;
  starts_at: string | null;
  ends_at: string | null;
};

export function defaultHeroLayout(slot: 1 | 2): HomeHeroLayout {
  return slot === 1 ? "left_content" : "right_content";
}

function scheduleFields(
  row?: Partial<HeroSlotRow>,
  now?: Date,
): {
  startsAt: string | null;
  endsAt: string | null;
  scheduleStatus: HeroScheduleStatus;
  isOnAir: boolean;
} {
  const startsAt = row?.starts_at ?? null;
  const endsAt = row?.ends_at ?? null;
  const isActive = Boolean(row?.is_active);
  const title = row?.title;
  const path = row?.highlight_storage_path;
  return {
    startsAt,
    endsAt,
    scheduleStatus: resolveHeroScheduleStatus({
      isActive,
      title,
      highlightStoragePath: path,
      startsAt,
      endsAt,
      now,
    }),
    isOnAir: isHomeHighlightBannerOnAir({
      isActive,
      title,
      highlightStoragePath: path,
      startsAt,
      endsAt,
      now,
    }),
  };
}

/**
 * Section placeholder for incomplete/inactive/off-schedule public faces.
 * Must NOT leak draft layout, texts, or CTA — those only appear when on air.
 */
export function buildHeroPlaceholderSlide(
  slot: 1 | 2,
  options?: {
    isActive?: boolean;
    hasPersistedSlot?: boolean;
    startsAt?: string | null;
    endsAt?: string | null;
    title?: string | null;
    highlightStoragePath?: string | null;
    now?: Date;
  },
): HomeHeroSlide {
  const segment = slotToSegment(slot);
  const media = resolveHomeHighlightImage({
    segment,
    signedHighlightUrl: null,
  });
  const sched = scheduleFields(
    {
      is_active: options?.isActive ?? false,
      title: options?.title ?? null,
      highlight_storage_path: options?.highlightStoragePath ?? null,
      starts_at: options?.startsAt ?? null,
      ends_at: options?.endsAt ?? null,
    },
    options?.now,
  );
  return {
    id: `placeholder-slot-${slot}`,
    slot,
    layout: defaultHeroLayout(slot),
    segment,
    title: "",
    href: null,
    ctaEnabled: false,
    ctaLabel: null,
    ctaKind: null,
    imageUrl: media.imageUrl,
    imageAlt: media.imageAlt,
    highlightAltText: null,
    imageSource: media.imageSource,
    hasPersistedSlot: Boolean(options?.hasPersistedSlot),
    hasOwnHighlightImage: false,
    isComplete: false,
    isOnAir: false,
    isActive: options?.isActive ?? false,
    startsAt: sched.startsAt,
    endsAt: sched.endsAt,
    scheduleStatus: sched.scheduleStatus,
  };
}

export function resolveHeroCtaHref(input: {
  ctaEnabled: boolean;
  ctaKind: HomeHeroCtaKind | null;
  ctaUrl: string | null;
  companyWhatsAppDigits: string | null;
}): string | null {
  if (!input.ctaEnabled || !input.ctaKind) return null;
  if (input.ctaKind === "company_whatsapp") {
    const digits = normalizeWhatsAppDigits(
      input.companyWhatsAppDigits ?? "",
    );
    if (!digits || !isValidWhatsAppDigits(digits)) return null;
    return `https://wa.me/${digits}`;
  }
  const url = input.ctaUrl?.trim() ?? "";
  if (!url) return null;
  return url;
}

/**
 * Map one slot row to a slide.
 * Public off-air / incomplete → section placeholder (no draft leak).
 * Admin → configured fields + schedule status even when off-air.
 */
export function mapHeroSlotRowToSlide(input: {
  row: HeroSlotRow;
  signedHighlightUrl: string | null;
  companyWhatsAppDigits: string | null;
  asAdmin?: boolean;
  now?: Date;
}): HomeHeroSlide {
  const { row, companyWhatsAppDigits } = input;
  const asAdmin = Boolean(input.asAdmin);
  const now = input.now;
  const slot = row.slot;
  const segment = slotToSegment(slot);
  const contentComplete = isHomeHighlightBannerComplete({
    isActive: row.is_active,
    title: row.title,
    highlightStoragePath: row.highlight_storage_path,
  });
  const onAir = isHomeHighlightBannerOnAir({
    isActive: row.is_active,
    title: row.title,
    highlightStoragePath: row.highlight_storage_path,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    now,
  });
  const scheduleStatus = resolveHeroScheduleStatus({
    isActive: row.is_active,
    title: row.title,
    highlightStoragePath: row.highlight_storage_path,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    now,
  });

  if (!onAir && !asAdmin) {
    return buildHeroPlaceholderSlide(slot, {
      isActive: row.is_active,
      hasPersistedSlot: true,
      startsAt: row.starts_at,
      endsAt: row.ends_at,
      title: row.title,
      highlightStoragePath: row.highlight_storage_path,
      now,
    });
  }

  const useOwnImage = asAdmin
    ? Boolean(input.signedHighlightUrl)
    : onAir && Boolean(input.signedHighlightUrl);

  const media = resolveHomeHighlightImage({
    segment,
    signedHighlightUrl: useOwnImage ? input.signedHighlightUrl : null,
    highlightAltText: row.highlight_alt_text,
  });

  const ctaEnabled = Boolean(row.cta_enabled);
  const href = resolveHeroCtaHref({
    ctaEnabled,
    ctaKind: row.cta_kind,
    ctaUrl: row.cta_url,
    companyWhatsAppDigits,
  });

  return {
    id: `slot-${slot}`,
    slot,
    layout: row.layout ?? defaultHeroLayout(slot),
    segment,
    eyebrow: row.eyebrow?.trim() || undefined,
    title: row.title?.trim() || "",
    body: row.body?.trim() || undefined,
    price: row.price_label?.trim() || undefined,
    href: ctaEnabled ? href : null,
    ctaEnabled,
    ctaLabel: ctaEnabled ? row.cta_label?.trim() || "Saiba mais" : null,
    ctaKind: ctaEnabled ? row.cta_kind : null,
    imageUrl: media.imageUrl,
    imageAlt: media.imageAlt,
    highlightAltText: row.highlight_alt_text?.trim() || null,
    imageSource: media.imageSource,
    hasPersistedSlot: true,
    hasOwnHighlightImage:
      Boolean(row.highlight_storage_path) && media.imageSource === "admin",
    isComplete: contentComplete,
    isOnAir: onAir,
    isActive: row.is_active,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    scheduleStatus,
  };
}
