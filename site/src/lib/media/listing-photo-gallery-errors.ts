/**
 * Phase 4.4 — typed gallery mutation errors (cover / reorder).
 * Safe public messages only — no paths, tokens, or Storage internals.
 */

export const LISTING_PHOTO_GALLERY_ERROR_CODES = [
  "UNAUTHENTICATED",
  "FORBIDDEN",
  "UNCONFIGURED",
  "NOT_FOUND",
  "ARCHIVED",
  "INVALID_INPUT",
  "MEDIA_CONFLICT",
  "VERSION_CONFLICT",
  "OPERATION_FAILED",
] as const;

export type ListingPhotoGalleryErrorCode =
  (typeof LISTING_PHOTO_GALLERY_ERROR_CODES)[number];

export const LISTING_PHOTO_GALLERY_MESSAGES: Record<
  ListingPhotoGalleryErrorCode,
  string
> = {
  UNAUTHENTICATED: "Faça login para continuar.",
  FORBIDDEN: "Sua sessão não pode gerenciar o catálogo.",
  UNCONFIGURED: "O serviço de catálogo não está configurado.",
  NOT_FOUND: "Anúncio não encontrado.",
  ARCHIVED: "Não é possível alterar fotos de um anúncio arquivado.",
  INVALID_INPUT: "Dados inválidos para esta operação.",
  MEDIA_CONFLICT:
    "A galeria mudou. Recarregue as fotos antes de continuar.",
  VERSION_CONFLICT:
    "Este anúncio foi alterado por outra pessoa. Recarregue para ver a versão atual.",
  OPERATION_FAILED: "Não foi possível concluir a operação. Tente novamente.",
};

export type ListingPhotoGalleryError = {
  code: ListingPhotoGalleryErrorCode;
  message: string;
};

export function galleryError(
  code: ListingPhotoGalleryErrorCode,
): ListingPhotoGalleryError {
  return { code, message: LISTING_PHOTO_GALLERY_MESSAGES[code] };
}
