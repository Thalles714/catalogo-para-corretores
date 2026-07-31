/**
 * Phase 4.6 — typed publication media gate errors.
 * Safe public messages only — no paths, tokens, or Storage internals.
 */

export const LISTING_PUBLICATION_ERROR_CODES = [
  "UNAUTHENTICATED",
  "FORBIDDEN",
  "UNCONFIGURED",
  "LISTING_NOT_FOUND",
  "LISTING_ARCHIVED",
  "PHOTO_REQUIRED",
  "MEDIA_INCONSISTENT",
  "MEDIA_CONFLICT",
  "VERSION_CONFLICT",
  "VALIDATION",
  "STORAGE_OBJECT_MISSING",
  "OPERATION_FAILED",
] as const;

export type ListingPublicationErrorCode =
  (typeof LISTING_PUBLICATION_ERROR_CODES)[number];

export const LISTING_PUBLICATION_MESSAGES: Record<
  ListingPublicationErrorCode,
  string
> = {
  UNAUTHENTICATED: "Faça login para continuar.",
  FORBIDDEN: "Sua sessão não pode gerenciar o catálogo.",
  UNCONFIGURED: "O serviço de catálogo não está configurado.",
  LISTING_NOT_FOUND: "Anúncio não encontrado.",
  LISTING_ARCHIVED:
    "Anúncios arquivados não podem ser publicados. Restaure como rascunho antes.",
  PHOTO_REQUIRED: "Adicione pelo menos uma foto antes de publicar.",
  MEDIA_INCONSISTENT:
    "As fotos deste anúncio precisam ser atualizadas. Volte à etapa Fotos.",
  MEDIA_CONFLICT: "As fotos ainda estão sendo atualizadas. Tente novamente.",
  VERSION_CONFLICT:
    "Este anúncio foi alterado por outra pessoa. Recarregue para ver a versão atual.",
  VALIDATION: "Preencha os itens obrigatórios antes de publicar.",
  STORAGE_OBJECT_MISSING:
    "Não foi possível confirmar as fotos deste anúncio. Atualize a galeria antes de publicar.",
  OPERATION_FAILED: "Não foi possível publicar o anúncio. Tente novamente.",
};

export type ListingPublicationError = {
  code: ListingPublicationErrorCode;
  message: string;
};

export function publicationError(
  code: ListingPublicationErrorCode,
): ListingPublicationError {
  return { code, message: LISTING_PUBLICATION_MESSAGES[code] };
}

export function mapPublishRpcReason(
  reason: string | null | undefined,
): ListingPublicationError {
  switch (reason) {
    case "forbidden":
      return publicationError("FORBIDDEN");
    case "not_found":
      return publicationError("LISTING_NOT_FOUND");
    case "archived":
      return publicationError("LISTING_ARCHIVED");
    case "photo_required":
      return publicationError("PHOTO_REQUIRED");
    case "media_inconsistent":
      return publicationError("MEDIA_INCONSISTENT");
    case "conflict":
      return publicationError("VERSION_CONFLICT");
    case "validation":
      return publicationError("VALIDATION");
    default:
      return publicationError("OPERATION_FAILED");
  }
}
