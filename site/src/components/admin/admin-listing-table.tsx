"use client";

import Image from "next/image";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { AdminListItem } from "@/lib/admin/types";
import { AdminCommercialBadge, AdminPublicationBadge } from "@/components/admin/admin-status-badge";
import { AdminEmptyState } from "@/components/admin/admin-empty-state";
import { ListingActionMenu } from "@/components/admin/listing-action-menu";
import { batchListingAction } from "@/app/admin/listing-actions";

function updated(iso: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(iso));
}

function MobileListingCard({ item }: { item: AdminListItem }) {
  return (
    <article className="border-b border-line/60 px-4 py-4 last:border-b-0">
      <div className="flex gap-3">
        <div className="relative size-14 shrink-0 overflow-hidden rounded-lg bg-line/40">
          {item.coverUrl ? (
            <Image
              src={item.coverUrl}
              alt={item.coverAlt}
              fill
              className="object-cover"
              sizes="56px"
            />
          ) : (
            <span className="flex h-full items-center justify-center text-[10px] text-ink-muted">
              Sem foto
            </span>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold text-ink" title={item.title}>
            {item.title}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <p className="whitespace-nowrap tabular-nums text-sm font-medium text-ink">
              {item.priceLabel}
            </p>
            <AdminCommercialBadge status={item.commercialStatus} />
            <div className="ml-auto">
              <ListingActionMenu item={item} />
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}

export function AdminListingTable({
  items,
  segment,
}: {
  items: AdminListItem[];
  segment: "rural" | "machine";
}) {
  const [selected, setSelected] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const runBatch = (
    action: "publish" | "unpublish" | "archive" | "restore" | "commercial" | "delete",
    commercial?: "available" | "reserved" | "sold",
  ) => {
    if (
      action === "delete" &&
      !window.confirm(
        `Excluir permanentemente ${selected.length} anúncio(s)? Esta ação não pode ser desfeita.`,
      )
    ) {
      return;
    }
    startTransition(async () => {
      const rows = items.filter((item) => selected.includes(item.id));
      const result = await batchListingAction(
        rows.map((item) => ({
          id: item.id,
          version: item.version,
          listingType: item.listingType,
        })),
        action,
        commercial,
      );
      if (!result.ok) {
        setMessage(result.message);
        return;
      }
      const reasons = [...new Set(result.failed.map((row) => row.reason))].join(
        " · ",
      );
      const verb = action === "delete" ? "excluído(s)" : "alterado(s)";
      setMessage(
        `${result.succeeded} ${verb}${result.failed.length ? `; ${result.failed.length} falharam: ${reasons}.` : "."}`,
      );
      if (result.succeeded) {
        setSelected([]);
        router.refresh();
      }
    });
  };
  if (!items.length) {
    return (
      <AdminEmptyState
        title="Nenhum anúncio encontrado"
        description="Ajuste os filtros ou aguarde a próxima etapa de cadastro."
      />
    );
  }

  return (
    <>
      {selected.length ? (
        <div className="admin-glass-card mb-4 flex flex-wrap items-center gap-2 p-3 text-sm">
          <span className="font-semibold">{selected.length} selecionado(s)</span>
          <button
            type="button"
            disabled={pending}
            onClick={() => runBatch("publish")}
            className="rounded-lg bg-brand-green px-3 py-2 font-semibold text-white hover:bg-brand-green-hover disabled:opacity-50"
          >
            Publicar
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() => runBatch("unpublish")}
            className="rounded-lg border border-line bg-paper/70 px-3 py-2 disabled:opacity-50"
          >
            Despublicar
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() => runBatch("archive")}
            className="rounded-lg border border-line bg-paper/70 px-3 py-2 disabled:opacity-50"
          >
            Arquivar
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() => runBatch("delete")}
            className="rounded-lg border border-danger/40 bg-paper/70 px-3 py-2 font-semibold text-danger hover:bg-danger-soft disabled:opacity-50"
          >
            Excluir
          </button>
          <label className="inline-flex items-center gap-2 text-ink-muted">
            <span className="sr-only">Situação comercial</span>
            <select
              disabled={pending}
              defaultValue=""
              className="min-h-9 rounded-lg border border-line bg-paper px-2 text-ink disabled:opacity-50"
              onChange={(event) => {
                const value = event.target.value as
                  | "available"
                  | "reserved"
                  | "sold"
                  | "";
                if (!value) return;
                runBatch("commercial", value);
                event.target.value = "";
              }}
            >
              <option value="">Situação…</option>
              <option value="available">Disponível</option>
              <option value="reserved">Reservado</option>
              <option value="sold">Vendido</option>
            </select>
          </label>
          <span role="status" className="text-ink-muted">
            {message}
          </span>
        </div>
      ) : null}

      <div
        className="admin-glass-card overflow-hidden sm:hidden"
        aria-label="Lista de anúncios"
      >
        {items.map((item) => (
          <MobileListingCard key={item.id} item={item} />
        ))}
      </div>

      <div
        className="admin-glass-card hidden overflow-x-auto sm:block"
        role="region"
        aria-label="Tabela de anúncios"
        tabIndex={0}
      >
        <table className="w-full min-w-[42rem] border-collapse text-left text-sm xl:min-w-full">
          <caption className="sr-only">Lista de anúncios.</caption>
          <thead className="admin-table-surface border-b border-line/70 text-[11px] uppercase tracking-wide text-ink-muted">
            <tr>
              <th className="hidden w-10 px-4 py-3.5 sm:table-cell">
                <input
                  type="checkbox"
                  checked={selected.length === items.length}
                  onChange={(event) =>
                    setSelected(
                      event.target.checked ? items.map((item) => item.id) : [],
                    )
                  }
                  aria-label="Selecionar todos os anúncios"
                />
              </th>
              <th className="px-4 py-3.5 font-medium">Anúncio</th>
              <th className="hidden w-36 px-4 py-3.5 font-medium xl:table-cell">
                Localização
              </th>
              <th className="w-32 px-4 py-3.5 font-medium">Preço</th>
              <th className="w-32 px-4 py-3.5 font-medium">Status</th>
              <th className="hidden w-32 px-4 py-3.5 font-medium lg:table-cell">
                Publicação
              </th>
              <th className="w-44 px-4 py-3.5 font-medium">Ações</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr
                key={item.id}
                className="h-[4.5rem] border-b border-line/50 align-middle transition-colors duration-150 last:border-b-0 hover:bg-white/45 focus-within:bg-brand-green-soft/50 motion-reduce:transition-none"
              >
                <td className="hidden px-4 sm:table-cell">
                  <input
                    type="checkbox"
                    checked={selected.includes(item.id)}
                    onChange={(event) =>
                      setSelected((old) =>
                        event.target.checked
                          ? [...old, item.id]
                          : old.filter((id) => id !== item.id),
                      )
                    }
                    aria-label={`Selecionar ${item.title}`}
                  />
                </td>
                <td className="min-w-0 px-4 py-2">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="relative size-12 shrink-0 overflow-hidden rounded-lg bg-line/40 shadow-[inset_0_0_0_1px_rgb(18_22_18/0.06)]">
                      {item.coverUrl ? (
                        <Image
                          src={item.coverUrl}
                          alt={item.coverAlt}
                          fill
                          className="object-cover"
                          sizes="48px"
                        />
                      ) : (
                        <span className="flex h-full items-center justify-center text-[10px] text-ink-muted">
                          Sem foto
                        </span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <p
                        className="truncate font-semibold text-ink"
                        title={item.title}
                      >
                        {item.title}
                      </p>
                      <p
                        className="truncate text-xs text-ink-muted"
                        title={[
                          item.typeLabel,
                          segment === "machine"
                            ? [item.brandModel, item.year]
                                .filter(Boolean)
                                .join(" · ")
                            : null,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      >
                        {[
                          item.typeLabel,
                          segment === "machine"
                            ? [item.brandModel, item.year]
                                .filter(Boolean)
                                .join(" · ")
                            : null,
                        ]
                          .filter(Boolean)
                          .join(" · ")}{" "}
                        · {updated(item.updatedAt)}
                      </p>
                    </div>
                  </div>
                </td>
                <td
                  className="hidden truncate px-4 text-ink-muted xl:table-cell"
                  title={[item.city, item.state].filter(Boolean).join(", ")}
                >
                  {[item.city, item.state].filter(Boolean).join(", ") || "—"}
                </td>
                <td className="whitespace-nowrap px-4 font-medium tabular-nums text-ink">
                  {item.priceLabel}
                </td>
                <td className="whitespace-nowrap px-4">
                  <AdminCommercialBadge status={item.commercialStatus} />
                </td>
                <td className="hidden whitespace-nowrap px-4 lg:table-cell">
                  <AdminPublicationBadge status={item.publicationStatus} />
                </td>
                <td className="px-4">
                  <ListingActionMenu item={item} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
export const AdminTable = AdminListingTable;
