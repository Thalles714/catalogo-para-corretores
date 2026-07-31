/**
 * Home Destaques / independent promotional banner assembly.
 *
 * Image resolution:
 *   valid own highlight-slot image (home-highlights)
 *   → temporary/placeholder owned by highlights section
 *   → safe visual absence
 *
 * NEVER fallback to listing cover, gallery, featured, or recent listings.
 * Text is owned by home_hero_slots — never live-read from listings.
 *
 * Public incomplete/inactive slots → section placeholder (no draft layout/text leak).
 * Complete content = is_active + title + highlight_storage_path.
 * Public on-air also requires schedule window (see home-highlight-schedule).
 */

import { createClient } from "@/lib/supabase/server";
import { getCompanyWhatsAppDigits } from "@/lib/contact/company-contact";
import { createHomeHighlightImageSignedUrl } from "@/lib/storage/home-highlight-signed-url";
import { isHomeHighlightBannerOnAir } from "@/lib/listings/home-highlight-schedule";
import { HOME_HERO_SLIDE_LIMIT } from "./constants";
import {
  buildHeroPlaceholderSlide,
  mapHeroSlotRowToSlide,
  type HeroSlotRow,
} from "./home-hero-map";

export type {
  HomeHeroCtaKind,
  HomeHeroImageSource,
  HomeHeroLayout,
  HomeHeroSegment,
  HomeHeroSlide,
} from "./home-hero-types";
export {
  HERO_PLACEHOLDER_IMAGES,
  HOME_HERO_LAYOUT_LABELS,
  slotToSegment,
} from "./home-hero-types";
export {
  buildHeroPlaceholderSlide,
  mapHeroSlotRowToSlide,
  resolveHeroCtaHref,
  type HeroSlotRow,
} from "./home-hero-map";

async function fetchHeroSlotRows(): Promise<HeroSlotRow[]> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("home_hero_slots")
      .select(
        `slot, is_active, layout, eyebrow, title, body, price_label,
         cta_enabled, cta_label, cta_kind, cta_url,
         highlight_storage_path, highlight_alt_text, starts_at, ends_at`,
      )
      .order("slot");

    if (error || !data) {
      if (error && process.env.NODE_ENV === "development") {
        console.error("[home-hero] slots:", error.message);
      }
      return [];
    }

    return (data as HeroSlotRow[]).filter(
      (row) => row.slot === 1 || row.slot === 2,
    );
  } catch (error) {
    if (process.env.NODE_ENV === "development") {
      console.error("[home-hero] slots failed", error);
    }
    return [];
  }
}

/**
 * Home Destaques slides — always 2 addressable faces (cube).
 * Incomplete / inactive → section placeholder (never catalog; never draft leak).
 */
export async function getHomeHeroSlides(
  limit = HOME_HERO_SLIDE_LIMIT,
  options?: { asAdmin?: boolean },
): Promise<import("./home-hero-types").HomeHeroSlide[]> {
  const asAdmin = Boolean(options?.asAdmin);
  const [rows, companyWhatsAppDigits] = await Promise.all([
    fetchHeroSlotRows(),
    getCompanyWhatsAppDigits(),
  ]);

  const bySlot = new Map<1 | 2, HeroSlotRow>();
  for (const row of rows) {
    if (row.slot === 1 || row.slot === 2) bySlot.set(row.slot, row);
  }

  const max = Math.min(Math.max(limit, 0), 2) as 0 | 1 | 2;
  const slotNumbers = ([1, 2] as const).slice(0, max) as (1 | 2)[];
  const slides: import("./home-hero-types").HomeHeroSlide[] = [];

  for (const slotNumber of slotNumbers) {
    const row = bySlot.get(slotNumber);
    if (!row) {
      slides.push(buildHeroPlaceholderSlide(slotNumber));
      continue;
    }

    const onAir = isHomeHighlightBannerOnAir({
      isActive: row.is_active,
      title: row.title,
      highlightStoragePath: row.highlight_storage_path,
      startsAt: row.starts_at,
      endsAt: row.ends_at,
    });

    let signedHighlightUrl: string | null = null;
    if (row.highlight_storage_path && (onAir || asAdmin)) {
      const signed = await createHomeHighlightImageSignedUrl(
        row.highlight_storage_path,
        { expiresIn: 3600, asAdmin },
      );
      signedHighlightUrl = signed.ok ? signed.signedUrl : null;
    }

    slides.push(
      mapHeroSlotRowToSlide({
        row,
        signedHighlightUrl,
        companyWhatsAppDigits,
        asAdmin,
      }),
    );
  }

  return slides;
}
