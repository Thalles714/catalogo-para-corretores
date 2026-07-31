"use client";

import { useId, useRef, useState, useTransition } from "react";
import {
  deleteListingPhotoAction,
  loadListingGalleryAction,
  reorderListingPhotosAction,
  setListingPhotoCoverAction,
  uploadListingPhotoAction,
} from "@/app/admin/listing-media-actions";
import { ListingPhotoCard } from "@/components/admin/listing-photo-card";

export type ListingMediaManagerPhoto = {
  id: string;
  position: number;
  isCover: boolean;
  altText: string;
  previewUrl: string | null;
};

type ListingMediaManagerProps = {
  listingId: string;
  /** Optimistic concurrency token from the parent form (`listings.version`). */
  expectedVersion: number;
  initialPhotos: ListingMediaManagerPhoto[];
  maxCount: number;
  /** @deprecated Prefer publicationStatus; kept for callers. No longer blocks media when archived. */
  readOnly?: boolean;
  /** publication_status — used to block removing the last published photo; archived tip. */
  publicationStatus?: string;
  listingTitle?: string;
  /**
   * Elevates confirmed gallery state to the parent form (A1).
   * Fired only after confirmed server success (load/upload/cover/reorder/delete/refresh).
   * On error the last confirmed parent state is left untouched.
   */
  onPhotosChange?: (photos: ListingMediaManagerPhoto[]) => void;
  /** Block 8: keep form `version` in sync after media mutations. */
  onListingVersionChange?: (version: number) => void;
  /** Block 8: listing.version conflict — parent shows reload banner. */
  onVersionConflict?: () => void;
};

function sortPhotos(next: ListingMediaManagerPhoto[]) {
  return [...next].sort(
    (a, b) => a.position - b.position || a.id.localeCompare(b.id),
  );
}

/**
 * Admin gallery: upload (4.3), cover/reorder (4.4), delete (4.5).
 * Keeps local photo state so form field edits are not wiped by refresh.
 * Confirmed gallery snapshots are elevated via onPhotosChange for Revisar.
 * No optimistic delete — wait for server then elevate.
 */
export function ListingMediaManager({
  listingId,
  expectedVersion,
  initialPhotos,
  maxCount,
  publicationStatus,
  listingTitle,
  onPhotosChange,
  onListingVersionChange,
  onVersionConflict,
}: ListingMediaManagerProps) {
  const inputId = useId();
  const fileRef = useRef<HTMLInputElement>(null);
  const [photos, setPhotos] = useState(initialPhotos);
  const [statusMessage, setStatusMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [uploading, setUploading] = useState(false);
  const [pending, startTransition] = useTransition();
  const busy = uploading || pending;
  const atLimit = photos.length >= maxCount;
  const isArchived = publicationStatus === "archived";
  const mutationsLocked = false;
  const isPublished = publicationStatus === "published";
  const blockLastPublished = isPublished && photos.length <= 1;
  const lastPublishedReason =
    "Não é possível remover a última foto de um anúncio publicado. Despublique antes.";

  /** Local-only update (e.g. optimistic reorder before server confirms). */
  const applyLocalPhotos = (next: ListingMediaManagerPhoto[]) => {
    setPhotos(sortPhotos(next));
  };

  /** Confirmed server snapshot — updates local UI and elevates to the form. */
  const confirmPhotos = (next: ListingMediaManagerPhoto[]) => {
    const sorted = sortPhotos(next);
    setPhotos(sorted);
    onPhotosChange?.(sorted);
  };

  const noteVersion = (version: number | undefined) => {
    if (typeof version === "number" && version >= 1) {
      onListingVersionChange?.(version);
    }
  };

  const handleMutationError = (code: string, message: string) => {
    setStatusMessage("");
    if (code === "VERSION_CONFLICT") {
      setErrorMessage(message);
      onVersionConflict?.();
      return;
    }
    setErrorMessage(
      code === "MEDIA_CONFLICT"
        ? "A galeria mudou. Use “Atualizar fotos”."
        : message,
    );
  };

  const reloadGallery = () => {
    startTransition(async () => {
      setErrorMessage("");
      const result = await loadListingGalleryAction(listingId);
      if (!result.ok) {
        setErrorMessage(result.error.message);
        return;
      }
      confirmPhotos(result.gallery.photos);
      setStatusMessage("Fotos atualizadas.");
    });
  };

  const onFileChange = async (fileList: FileList | null) => {
    if (!fileList?.[0] || mutationsLocked || atLimit || busy) return;
    const file = fileList[0];
    setUploading(true);
    setErrorMessage("");
    setStatusMessage("Enviando foto…");
    try {
      const result = await uploadListingPhotoAction(
        listingId,
        file,
        expectedVersion,
      );
      if (!result.ok) {
        handleMutationError(result.error.code, result.error.message);
        return;
      }
      noteVersion(result.listingVersion);
      setStatusMessage(
        result.photo.isCover
          ? "Foto enviada e definida como capa."
          : "Foto enviada com sucesso.",
      );
      // Reload signed previews from server (upload result has no signed URL).
      const gallery = await loadListingGalleryAction(listingId);
      if (gallery.ok) {
        confirmPhotos(gallery.gallery.photos);
      } else {
        // Upload confirmed; append minimal row (photoId identity; no URL persist).
        confirmPhotos([
          ...photos,
          {
            id: result.photo.id,
            position: result.photo.position,
            isCover: result.photo.isCover,
            altText: result.photo.altText || listingTitle || "",
            previewUrl: null,
          },
        ]);
      }
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const onSetCover = (photoId: string) => {
    if (mutationsLocked || busy) return;
    startTransition(async () => {
      setErrorMessage("");
      setStatusMessage("Atualizando capa…");
      const result = await setListingPhotoCoverAction(
        listingId,
        photoId,
        expectedVersion,
      );
      if (!result.ok) {
        handleMutationError(result.error.code, result.error.message);
        return;
      }
      noteVersion(result.listingVersion);
      if (result.photos.length) {
        confirmPhotos(result.photos);
      } else {
        confirmPhotos(
          photos.map((photo) => ({
            ...photo,
            isCover: photo.id === result.coverPhotoId,
          })),
        );
      }
      setStatusMessage("Capa atualizada.");
    });
  };

  const movePhoto = (photoId: string, direction: -1 | 1) => {
    if (mutationsLocked || busy) return;
    const index = photos.findIndex((photo) => photo.id === photoId);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= photos.length) return;

    const reordered = [...photos];
    const [item] = reordered.splice(index, 1);
    reordered.splice(target, 0, item);
    const photoIds = reordered.map((photo) => photo.id);
    const optimistic = reordered.map((photo, position) => ({
      ...photo,
      position,
    }));
    // Optimistic local order only; elevate after server confirms.
    applyLocalPhotos(optimistic);

    startTransition(async () => {
      setErrorMessage("");
      setStatusMessage("Reordenando fotos…");
      const result = await reorderListingPhotosAction(
        listingId,
        photoIds,
        expectedVersion,
      );
      if (!result.ok) {
        handleMutationError(result.error.code, result.error.message);
        const gallery = await loadListingGalleryAction(listingId);
        if (gallery.ok) confirmPhotos(gallery.gallery.photos);
        return;
      }
      noteVersion(result.listingVersion);
      if (result.photos.length) {
        confirmPhotos(result.photos);
      } else {
        confirmPhotos(optimistic);
      }
      setStatusMessage("Ordem atualizada.");
    });
  };

  const onDelete = (photoId: string) => {
    if (mutationsLocked || busy) return;
    if (blockLastPublished) {
      setStatusMessage("");
      setErrorMessage(lastPublishedReason);
      return;
    }
    startTransition(async () => {
      setErrorMessage("");
      setStatusMessage("Excluindo foto…");
      // No optimistic remove — wait for server confirmation, then elevate.
      const result = await deleteListingPhotoAction(
        listingId,
        photoId,
        expectedVersion,
      );
      if (!result.ok) {
        handleMutationError(result.error.code, result.error.message);
        if (
          result.error.code === "DELETE_PARTIAL_FAILURE" ||
          result.error.code === "METADATA_DELETE_FAILED"
        ) {
          const gallery = await loadListingGalleryAction(listingId);
          if (gallery.ok) confirmPhotos(gallery.gallery.photos);
        }
        return;
      }
      noteVersion(result.listingVersion);
      if (result.photos.length || result.remainingCount === 0) {
        confirmPhotos(result.photos);
      } else {
        const gallery = await loadListingGalleryAction(listingId);
        if (gallery.ok) confirmPhotos(gallery.gallery.photos);
      }
      setStatusMessage(
        result.alreadyDeleted
          ? "Esta foto já havia sido excluída."
          : result.wasCover &&
              result.remainingCount != null &&
              result.remainingCount > 0
            ? "Foto excluída. Nova capa definida automaticamente."
            : "Foto excluída.",
      );
    });
  };

  return (
    <section
      className="space-y-4"
      aria-labelledby="listing-media-heading"
      aria-busy={busy}
    >
      <div>
        <h2 id="listing-media-heading" className="font-semibold text-ink">
          Fotos do anúncio
        </h2>
        <p className="mt-1 text-sm text-ink-muted">
          JPEG, PNG ou WebP · até 5&nbsp;MiB por arquivo · máximo de {maxCount}{" "}
          fotos. Pré-visualizações usam links temporários (cerca de 5 minutos).
        </p>
      </div>

      {isArchived ? (
        <p role="status" className="border-l-2 border-line bg-paper px-4 py-3 text-sm text-ink-muted">
          Anúncio arquivado: fora do site público, mas você pode adicionar ou
          remover fotos normalmente. Para voltar ao ar, restaure e publique.
        </p>
      ) : null}

      {errorMessage ? (
        <p role="alert" className="border-l-2 border-danger bg-danger-soft px-4 py-3 text-sm text-ink">
          {errorMessage}
        </p>
      ) : null}
      {statusMessage ? (
        <p role="status" aria-live="polite" className="text-sm text-ink-muted">
          {statusMessage}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        <label
          htmlFor={inputId}
          className={`inline-flex min-h-11 cursor-pointer items-center rounded-sm bg-brand-green px-4 text-sm font-semibold text-white ${
            busy || mutationsLocked || atLimit ? "pointer-events-none opacity-50" : "active:scale-[0.97]"
          }`}
        >
          {uploading ? "Enviando…" : "Adicionar foto"}
        </label>
        <input
          ref={fileRef}
          id={inputId}
          type="file"
          accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
          disabled={busy || mutationsLocked || atLimit}
          className="sr-only"
          onChange={(event) => {
            void onFileChange(event.target.files);
          }}
        />
        <button
          type="button"
          disabled={busy}
          onClick={reloadGallery}
          className="min-h-11 rounded-sm border border-line px-4 text-sm font-semibold disabled:opacity-40"
        >
          Atualizar fotos
        </button>
        <span className="text-sm text-ink-muted">
          {photos.length} de {maxCount}
        </span>
      </div>

      {atLimit && !mutationsLocked ? (
        <p className="text-sm text-ink-muted">
          Limite de {maxCount} fotos atingido. Exclua uma foto para adicionar
          outra.
        </p>
      ) : null}

      {photos.length === 0 ? (
        <div className="border border-dashed border-line bg-paper px-4 py-8 text-center">
          <p className="text-sm font-medium text-ink">Nenhuma foto ainda</p>
          <p className="mt-2 text-sm text-ink-muted">
            Adicione pelo menos uma foto antes de publicar. A primeira foto
            vira a capa automaticamente.
          </p>
        </div>
      ) : (
        <ul className="grid gap-3" aria-label="Galeria de fotos do anúncio">
          {photos.map((photo, index) => (
            <ListingPhotoCard
              key={photo.id}
              photo={photo}
              index={index}
              total={photos.length}
              busy={busy}
              disabled={mutationsLocked}
              deleteBlocked={blockLastPublished}
              deleteBlockedReason={
                blockLastPublished ? lastPublishedReason : undefined
              }
              onSetCover={onSetCover}
              onMoveUp={(id) => movePhoto(id, -1)}
              onMoveDown={(id) => movePhoto(id, 1)}
              onDelete={onDelete}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
