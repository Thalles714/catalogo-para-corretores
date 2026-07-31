"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  deleteListingAction,
  duplicateListingAction,
  transitionListingAction,
} from "@/app/admin/listing-actions";
import type { AdminListItem } from "@/lib/admin/types";
import { LISTING_VERSION_CONFLICT_MESSAGE } from "@/lib/listings/listing-version-conflict";

export function ListingActionMenu({ item }: { item: AdminListItem }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [conflict, setConflict] = useState(false);
  const [pending, startTransition] = useTransition();
  const run = (
    action: "publish" | "unpublish" | "archive" | "restore" | "commercial",
    commercial?: "available" | "reserved" | "sold",
  ) => {
    if (
      (action === "archive" || action === "unpublish") &&
      !window.confirm(
        action === "archive"
          ? "Arquivar este anúncio? Ele poderá ser restaurado depois."
          : "Despublicar este anúncio? Ele deixará de aparecer no site.",
      )
    ) {
      return;
    }
    startTransition(async () => {
      setConflict(false);
      const result = await transitionListingAction(
        item.id,
        item.version,
        item.listingType,
        action,
        commercial,
      );
      if (result.ok) {
        setMessage("Alteração salva.");
        setOpen(false);
        router.refresh();
      } else {
        setMessage(result.message);
        if (result.reason === "conflict") {
          setConflict(true);
        }
      }
    });
  };
  const duplicate = () =>
    startTransition(async () => {
      const result = await duplicateListingAction(item.id, item.listingType);
      if (result.ok && result.href) router.push(result.href);
      else if (!result.ok) setMessage(result.message);
    });
  const remove = () => {
    if (
      !window.confirm(
        "Excluir este anúncio permanentemente? Esta ação não pode ser desfeita. O anúncio e as fotos serão removidos.",
      )
    ) {
      return;
    }
    startTransition(async () => {
      setConflict(false);
      const result = await deleteListingAction(item.id, item.version, item.listingType);
      if (result.ok) {
        setOpen(false);
        router.refresh();
      } else {
        setMessage(result.message);
        if (result.reason === "conflict") {
          setConflict(true);
        }
      }
    });
  };
  const edit =
    item.listingType === "machine"
      ? `/admin/maquinas/${item.id}/editar`
      : `/admin/imoveis/${item.id}/editar`;
  return (
    <div className="relative inline-flex flex-col items-end gap-1.5">
      <div className="inline-flex items-center gap-1.5">
        <Link
          href={edit}
          className="inline-flex min-h-9 items-center rounded-sm px-2 text-sm font-medium text-brand-green no-underline hover:underline"
        >
          Editar
        </Link>
        <Link
          href={item.publicHref}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-9 items-center rounded-sm px-1 text-sm font-medium text-brand-green no-underline hover:underline"
        >
          Ver no site
        </Link>
        <button
          type="button"
          onClick={() => setOpen((x) => !x)}
          aria-expanded={open}
          disabled={pending}
          className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-sm border border-line text-lg"
        >
          ⋯
        </button>
        {open ? (
          <div className="absolute right-0 top-10 z-20 w-52 border border-line bg-paper-elevated p-1 shadow-md">
            {item.publicationStatus === "draft" ? (
              <button
                onClick={() => run("publish")}
                className="block min-h-9 w-full px-3 text-left text-sm hover:bg-brand-green-soft"
              >
                Publicar
              </button>
            ) : null}
            {item.publicationStatus === "published" ? (
              <button
                onClick={() => run("unpublish")}
                className="block min-h-9 w-full px-3 text-left text-sm hover:bg-brand-green-soft"
              >
                Despublicar
              </button>
            ) : null}
            {item.publicationStatus !== "archived" ? (
              <button
                onClick={() => run("archive")}
                className="block min-h-9 w-full px-3 text-left text-sm hover:bg-brand-green-soft"
              >
                Arquivar
              </button>
            ) : (
              <button
                onClick={() => run("restore")}
                className="block min-h-9 w-full px-3 text-left text-sm hover:bg-brand-green-soft"
              >
                Restaurar como rascunho
              </button>
            )}
            {item.publicationStatus !== "archived" ? (
              <>
                <button
                  onClick={() => run("commercial", "available")}
                  className="block min-h-9 w-full px-3 text-left text-sm hover:bg-brand-green-soft"
                >
                  Marcar disponível
                </button>
                <button
                  onClick={() => run("commercial", "reserved")}
                  className="block min-h-9 w-full px-3 text-left text-sm hover:bg-brand-green-soft"
                >
                  Marcar reservado
                </button>
                <button
                  onClick={() => run("commercial", "sold")}
                  className="block min-h-9 w-full px-3 text-left text-sm hover:bg-brand-green-soft"
                >
                  Marcar vendido
                </button>
              </>
            ) : null}
            <button
              onClick={duplicate}
              className="block min-h-9 w-full px-3 text-left text-sm hover:bg-brand-green-soft"
            >
              Duplicar como rascunho
            </button>
            <button
              onClick={remove}
              className="block min-h-9 w-full px-3 text-left text-sm text-danger hover:bg-danger-soft"
            >
              Excluir anúncio
            </button>
          </div>
        ) : null}
      </div>
      {conflict ? (
        <div
          role="alert"
          className="max-w-xs border-l-2 border-danger bg-danger-soft px-3 py-2 text-left text-xs text-ink"
        >
          <p>{LISTING_VERSION_CONFLICT_MESSAGE}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-1 font-semibold text-danger underline"
          >
            Recarregar lista
          </button>
        </div>
      ) : message ? (
        <span className="sr-only" role="status">
          {message}
        </span>
      ) : null}
    </div>
  );
}
