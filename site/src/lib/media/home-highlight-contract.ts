/**
 * Home Destaques banner image limits (independent of listing photo limits).
 */

export const HOME_HIGHLIGHT_MIN_LONG_EDGE = 640;
export const HOME_HIGHLIGHT_MIN_SHORT_EDGE = 360;
export const HOME_HIGHLIGHT_MAX_BYTES = 3 * 1024 * 1024;

export function hasValidHomeHighlightDimensions(
  width: number,
  height: number,
): boolean {
  const longEdge = Math.max(width, height);
  const shortEdge = Math.min(width, height);
  return (
    longEdge >= HOME_HIGHLIGHT_MIN_LONG_EDGE &&
    shortEdge >= HOME_HIGHLIGHT_MIN_SHORT_EDGE
  );
}

export const HOME_HIGHLIGHT_IMAGE_MESSAGES = {
  FILE_TOO_LARGE:
    "A imagem do destaque deve ter no máximo 3 MB.",
  DIMENSIONS_TOO_SMALL:
    "A imagem deve ter pelo menos 640 px no lado maior e 360 px no lado menor. Para melhor resultado, prefira formato horizontal 16:9.",
} as const;
