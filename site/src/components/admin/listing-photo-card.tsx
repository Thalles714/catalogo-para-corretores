"use client";

import { useId, useState } from "react";

type ListingPhotoCardProps = {
  photo: {
    id: string;
    position: number;
    isCover: boolean;
    altText: string;
    previewUrl: string | null;
  };
  index: number;
  total: number;
  busy: boolean;
  disabled: boolean;
  /** When true, delete is blocked (last photo of a published listing). */
  deleteBlocked?: boolean;
  deleteBlockedReason?: string;
  onSetCover: (photoId: string) => void;
  onMoveUp: (photoId: string) => void;
  onMoveDown: (photoId: string) => void;
  onDelete: (photoId: string) => void;
};

/**
 * Single admin gallery photo row.
 * Phase 4.5: Excluir foto with accessible confirmation + cover / last-published hints.
 */
export function ListingPhotoCard({
  photo,
  index,
  total,
  busy,
  disabled,
  deleteBlocked = false,
  deleteBlockedReason,
  onSetCover,
  onMoveUp,
  onMoveDown,
  onDelete,
}: ListingPhotoCardProps) {
  const confirmId = useId();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const controlsDisabled = busy || disabled;
  const deleteDisabled = controlsDisabled || deleteBlocked;
  const label = photo.altText.trim() || `Foto ${index + 1}`;

  const confirmMessage = photo.isCover
    ? total > 1
      ? "Esta é a foto de capa. Ao excluir, outra foto passará a ser a capa. Continuar?"
      : "Excluir esta foto? O anúncio ficará sem fotos."
    : "Excluir esta foto? Esta ação remove o arquivo e o registro.";

  return (
    <li className="flex flex-col gap-3 border border-line bg-paper p-3 sm:flex-row sm:items-stretch">
      <div className="relative aspect-[4/3] w-full shrink-0 overflow-hidden bg-line/40 sm:w-40">
        {photo.previewUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL; not a static asset
          <img
            src={photo.previewUrl}
            alt={label}
            className="h-full w-full object-cover"
          />
        ) : (
          <div
            className="flex h-full min-h-28 items-center justify-center px-2 text-center text-xs text-ink-muted"
            role="img"
            aria-label="Prévia indisponível"
          >
            Prévia indisponível
          </div>
        )}
        {photo.isCover ? (
          <span className="absolute left-2 top-2 bg-brand-green px-2 py-1 text-xs font-semibold text-white">
            Capa
          </span>
        ) : null}
      </div>

      <div className="flex min-w-0 flex-1 flex-col justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-ink">{label}</p>
          <p className="mt-1 text-xs text-ink-muted">
            Posição {index + 1} de {total}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {!photo.isCover ? (
            <button
              type="button"
              disabled={controlsDisabled}
              onClick={() => onSetCover(photo.id)}
              className="min-h-11 rounded-sm bg-brand-green px-3 text-sm font-semibold text-white hover:bg-brand-green-hover disabled:opacity-40"
            >
              Capa
            </button>
          ) : (
            <span className="inline-flex min-h-11 items-center text-sm font-medium text-brand-green">
              Capa atual
            </span>
          )}
          <div className="inline-flex overflow-hidden rounded-sm border border-line">
            <button
              type="button"
              disabled={controlsDisabled || index === 0}
              onClick={() => onMoveUp(photo.id)}
              aria-label={`Mover foto ${index + 1} para cima`}
              className="min-h-11 border-r border-line px-3 text-sm font-semibold disabled:opacity-40"
            >
              ↑
            </button>
            <button
              type="button"
              disabled={controlsDisabled || index >= total - 1}
              onClick={() => onMoveDown(photo.id)}
              aria-label={`Mover foto ${index + 1} para baixo`}
              className="min-h-11 px-3 text-sm font-semibold disabled:opacity-40"
            >
              ↓
            </button>
          </div>
          {!confirmOpen ? (
            <button
              type="button"
              disabled={deleteDisabled}
              onClick={() => setConfirmOpen(true)}
              aria-label={`Excluir foto ${index + 1}`}
              title={deleteBlocked ? deleteBlockedReason : undefined}
              className="min-h-11 rounded-sm border border-danger px-3 text-sm font-semibold text-danger disabled:opacity-40"
            >
              Excluir
            </button>
          ) : null}
        </div>

        {deleteBlocked && deleteBlockedReason ? (
          <p className="text-xs text-ink-muted" role="status">
            {deleteBlockedReason}
          </p>
        ) : null}

        {confirmOpen ? (
          <div
            role="group"
            aria-labelledby={confirmId}
            className="border border-line bg-paper px-3 py-3"
          >
            <p id={confirmId} className="text-sm text-ink">
              {confirmMessage}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setConfirmOpen(false);
                  onDelete(photo.id);
                }}
                className="min-h-11 rounded-sm bg-danger px-4 text-sm font-semibold text-white disabled:opacity-40"
              >
                Confirmar exclusão
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirmOpen(false)}
                className="min-h-11 rounded-sm border border-line px-4 text-sm font-semibold disabled:opacity-40"
              >
                Cancelar
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </li>
  );
}
