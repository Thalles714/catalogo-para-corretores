"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { loadMoreRecentListingsAction } from "@/app/home-actions";
import { ListingCard } from "@/components/listings/listing-card";
import { HOME_RECENT_PAGE_SIZE } from "@/lib/listings/constants";
import type { CatalogListing } from "@/lib/listings/types";

function ChevronDown({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      aria-hidden
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M6.5 9.5 12 15l5.5-5.5" />
    </svg>
  );
}

export function HomeRecentListings({
  initialItems,
  initialHasMore,
}: {
  initialItems: CatalogListing[];
  initialHasMore: boolean;
}) {
  const [items, setItems] = useState(initialItems);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [pending, startTransition] = useTransition();

  if (items.length === 0) return null;

  const loadMore = () => {
    if (pending || !hasMore) return;
    startTransition(async () => {
      const next = await loadMoreRecentListingsAction(items.length);
      setItems((prev) => {
        const seen = new Set(prev.map((item) => item.id));
        const merged = [...prev];
        for (const item of next.items) {
          if (!seen.has(item.id)) merged.push(item);
        }
        return merged;
      });
      setHasMore(next.hasMore);
    });
  };

  return (
    <section
      aria-labelledby="home-recent-title"
      className="section-editorial border-b border-line/70"
    >
      <div className="ds-container">
        <div className="mb-10 flex flex-col gap-3 sm:mb-12 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2
              id="home-recent-title"
              className="text-3xl font-bold tracking-tight text-ink sm:text-4xl"
            >
              Oportunidades recentes
            </h2>
            <p className="mt-2 max-w-lg text-lg text-ink-muted">
              Novos anúncios no catálogo.
            </p>
          </div>
          <Link
            href="/fazendas-sitios"
            className="inline-flex min-h-12 items-center text-lg font-semibold text-brand-green underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green"
          >
            Ver catálogo
          </Link>
        </div>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 lg:gap-8">
          {items.map((item, i) => (
            <ListingCard
              key={item.id}
              listing={item}
              priority={i < HOME_RECENT_PAGE_SIZE && i < 3}
            />
          ))}
        </div>
        {hasMore ? (
          <div className="mt-10 flex justify-center sm:mt-12">
            <button
              type="button"
              onClick={loadMore}
              disabled={pending}
              aria-label="Ver mais oportunidades recentes"
              aria-busy={pending}
              className="inline-flex min-h-12 min-w-12 items-center justify-center rounded-full border border-line bg-paper-elevated text-brand-green shadow-sm transition-transform duration-[var(--motion-fast)] ease-[var(--ease-standard)] hover:border-brand-green hover:bg-brand-green-soft focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green active:scale-[0.97] disabled:opacity-50 motion-reduce:transition-none motion-reduce:active:scale-100"
            >
              <ChevronDown className="size-7" />
            </button>
          </div>
        ) : null}
      </div>
    </section>
  );
}
