/**
 * Exclusive Home highlight image resolution.
 *
 * Rule (mandatory):
 *   valid own highlight-slot image
 *   → temporary/placeholder owned by highlights section
 *   → safe visual absence
 *
 * NEVER use listing cover, first gallery photo, newest photo, or any listing_photos object.
 */

import {
  HERO_PLACEHOLDER_IMAGES,
  type HomeHeroImageSource,
  type HomeHeroSegment,
} from "./home-hero-types";

export type HighlightImageResolution = {
  imageUrl: string;
  imageAlt: string;
  imageSource: HomeHeroImageSource;
};

/**
 * Resolve the visual for one Home Destaques slot.
 * `signedHighlightUrl` must come from bucket home-highlights only.
 */
export function resolveHomeHighlightImage(input: {
  segment: HomeHeroSegment;
  signedHighlightUrl: string | null;
  highlightAltText?: string | null;
}): HighlightImageResolution {
  if (input.signedHighlightUrl) {
    return {
      imageUrl: input.signedHighlightUrl,
      imageAlt:
        input.highlightAltText?.trim() ||
        "Imagem do destaque da página inicial",
      imageSource: "admin",
    };
  }

  const media = HERO_PLACEHOLDER_IMAGES[input.segment];
  return {
    imageUrl: media.src,
    imageAlt: media.alt,
    imageSource: "placeholder",
  };
}

/** Complete public banner: active + title + own highlight image. */
export function isHomeHighlightBannerComplete(input: {
  isActive: boolean;
  title: string | null | undefined;
  highlightStoragePath: string | null | undefined;
}): boolean {
  return (
    input.isActive &&
    Boolean(input.title?.trim()) &&
    Boolean(input.highlightStoragePath?.trim())
  );
}
