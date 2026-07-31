/**
 * Phase 4.3 — typed listing photo upload errors (safe public messages).
 * Server-only convention: do not import from Client Components.
 */

import type { ListingPhotoValidationErrorCode } from "./listing-photo-contract";

export const LISTING_PHOTO_UPLOAD_ERROR_CODES = [
  "UNAUTHENTICATED",
  "FORBIDDEN",
  "UNCONFIGURED",
  "NOT_FOUND",
  "ARCHIVED",
  "INVALID_INPUT",
  "INVALID_PATH",
  "CONFLICT",
  "VERSION_CONFLICT",
  "PHOTO_LIMIT_REACHED",
  "UPLOAD_FAILED",
  "METADATA_INSERT_FAILED",
  "COMPENSATION_FAILED",
] as const;

export type ListingPhotoUploadErrorCode =
  | (typeof LISTING_PHOTO_UPLOAD_ERROR_CODES)[number]
  | ListingPhotoValidationErrorCode;

export const LISTING_PHOTO_UPLOAD_MESSAGES: Record<
  (typeof LISTING_PHOTO_UPLOAD_ERROR_CODES)[number],
  string
> = {
  UNAUTHENTICATED: "Faça login para continuar.",
  FORBIDDEN: "Sua sessão não pode gerenciar o catálogo.",
  UNCONFIGURED: "O serviço de catálogo não está configurado.",
  NOT_FOUND: "Anúncio não encontrado.",
  ARCHIVED: "Não é possível adicionar fotos a um anúncio arquivado.",
  INVALID_INPUT: "Dados de upload inválidos.",
  INVALID_PATH: "Caminho de armazenamento inválido.",
  CONFLICT: "Conflito ao gravar a foto. Tente novamente.",
  VERSION_CONFLICT:
    "Este anúncio foi alterado por outra pessoa. Recarregue para ver a versão atual.",
  PHOTO_LIMIT_REACHED:
    "Este anúncio já atingiu o limite de 15 fotos.",
  UPLOAD_FAILED: "Não foi possível enviar a imagem. Tente novamente.",
  METADATA_INSERT_FAILED:
    "A imagem foi recebida, mas não foi possível salvar os metadados. O arquivo foi removido.",
  COMPENSATION_FAILED:
    "Não foi possível concluir o upload com segurança. Contate o suporte se o problema persistir.",
};

export type ListingPhotoUploadError = {
  code: ListingPhotoUploadErrorCode;
  message: string;
};

export function uploadError(
  code: (typeof LISTING_PHOTO_UPLOAD_ERROR_CODES)[number],
): ListingPhotoUploadError {
  return { code, message: LISTING_PHOTO_UPLOAD_MESSAGES[code] };
}
