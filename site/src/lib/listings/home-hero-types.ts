/**
 * Shared Home Destaques / hero banner types and section placeholder assets.
 * Banners are independent of the catalog (no listing coupling).
 */

export type HomeHeroLayout =
  | "left_content"
  | "right_content"
  | "center_content";

export type HomeHeroCtaKind = "url" | "company_whatsapp";

/**
 * `admin` = exclusive highlight image from home-highlights.
 * `placeholder` = section-owned temporary illustrative media (module Destaques).
 * Never resolve from listing cover/gallery.
 */
export type HomeHeroImageSource = "admin" | "placeholder";

/** @deprecated Segment was catalog-era; placeholders stay slot-bound (1=rural, 2=machine). */
export type HomeHeroSegment = "rural" | "machine";

export type HomeHeroSlide = {
  id: string;
  slot: 1 | 2;
  layout: HomeHeroLayout;
  /** Slot 1 → rural placeholder; slot 2 → machine placeholder (temporary arts). */
  segment: HomeHeroSegment;
  eyebrow?: string;
  title: string;
  body?: string;
  price?: string;
  /** Resolved CTA href when button is enabled and valid; otherwise null. */
  href: string | null;
  ctaEnabled: boolean;
  ctaLabel: string | null;
  ctaKind: HomeHeroCtaKind | null;
  imageUrl: string;
  imageAlt: string;
  /** Stored highlight_alt_text (admin edit); null when unset. Distinct from resolved imageAlt fallbacks. */
  highlightAltText: string | null;
  imageSource: HomeHeroImageSource;
  /** True when the slot row exists in home_hero_slots. */
  hasPersistedSlot: boolean;
  /** True when highlight_storage_path is set. */
  hasOwnHighlightImage: boolean;
  /** True when active + title + own image — content is ready (schedule separate). */
  isComplete: boolean;
  /**
   * Public Home shows configured copy/CTA only when on-air
   * (complete + within schedule). Admin preview may still show draft copy.
   */
  isOnAir: boolean;
  isActive: boolean;
  startsAt: string | null;
  endsAt: string | null;
  scheduleStatus: import("./home-highlight-schedule").HeroScheduleStatus;
};

/** Local temporary illustrative media — owned by highlights section (2 cube faces). */
export const HERO_PLACEHOLDER_IMAGES = {
  rural: {
    src: "/images/hero/hero-fazenda.png",
    alt: "Imagem ilustrativa temporária de paisagem rural — não representa um anúncio",
  },
  machine: {
    src: "/images/hero/hero-trator.png",
    alt: "Imagem ilustrativa temporária de trator agrícola — não representa um anúncio",
  },
} as const;

export function slotToSegment(slot: 1 | 2): HomeHeroSegment {
  return slot === 1 ? "rural" : "machine";
}

export const HOME_HERO_LAYOUT_LABELS: Record<HomeHeroLayout, string> = {
  left_content: "Texto à esquerda",
  right_content: "Texto à direita",
  center_content: "Texto central",
};
