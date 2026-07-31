/**
 * Phase 4.5 — typed listing photo delete errors.
 * Safe public messages only — no paths, tokens, or Storage internals.
 */

export const LISTING_PHOTO_DELETE_ERROR_CODES = [
  "UNAUTHENTICATED",
  "FORBIDDEN",
  "UNCONFIGURED",
  "NOT_FOUND",
  "PHOTO_NOT_FOUND",
  "PHOTO_NOT_IN_LISTING",
  "LISTING_ARCHIVED",
  "LAST_PUBLISHED_PHOTO",
  "INVALID_INPUT",
  "INVALID_PATH",
  "MEDIA_CONFLICT",
  "VERSION_CONFLICT",
  "STORAGE_DELETE_FAILED",
  "METADATA_DELETE_FAILED",
  "DELETE_PARTIAL_FAILURE",
  "OPERATION_FAILED",
] as const;

export type ListingPhotoDeleteErrorCode =
  (typeof LISTING_PHOTO_DELETE_ERROR_CODES)[number];

export const LISTING_PHOTO_DELETE_MESSAGES: Record<
  ListingPhotoDeleteErrorCode,
  string
> = {
  UNAUTHENTICATED: "Faça login para continuar.",
  FORBIDDEN: "Sua sessão não pode gerenciar o catálogo.",
  UNCONFIGURED: "O serviço de catálogo não está configurado.",
  NOT_FOUND: "Anúncio não encontrado.",
  PHOTO_NOT_FOUND: "Foto não encontrada.",
  PHOTO_NOT_IN_LISTING: "Esta foto não pertence a este anúncio.",
  LISTING_ARCHIVED: "Não é possível alterar fotos de um anúncio arquivado.",
  LAST_PUBLISHED_PHOTO:
    "Não é possível remover a última foto de um anúncio publicado. Despublique antes.",
  INVALID_INPUT: "Dados inválidos para esta operação.",
  INVALID_PATH: "Caminho de mídia inválido.",
  MEDIA_CONFLICT: "A galeria mudou. Recarregue as fotos antes de continuar.",
  VERSION_CONFLICT:
    "Este anúncio foi alterado por outra pessoa. Recarregue para ver a versão atual.",
  STORAGE_DELETE_FAILED:
    "Não foi possível remover o arquivo. Tente novamente.",
  /** Used when Storage absence is proven but finalize/metadata delete fails. */
  METADATA_DELETE_FAILED:
    "O arquivo foi removido, mas o registro da foto não. Use Revisar sync / reconciliação.",
  /**
   * Reserved for ambiguous Storage↔metadata desync when absence was not proven.
   * Prefer METADATA_DELETE_FAILED after a successful absence confirm.
   */
  DELETE_PARTIAL_FAILURE:
    "Exclusão parcial: o arquivo e o registro podem estar dessincronizados. Execute a reconciliação.",
  OPERATION_FAILED: "Não foi possível excluir a foto. Tente novamente.",
};

export type ListingPhotoDeleteError = {
  code: ListingPhotoDeleteErrorCode;
  message: string;
};

export function deleteError(
  code: ListingPhotoDeleteErrorCode,
): ListingPhotoDeleteError {
  return { code, message: LISTING_PHOTO_DELETE_MESSAGES[code] };
}
