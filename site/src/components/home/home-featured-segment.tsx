import Link from "next/link";
import { ListingCard } from "@/components/listings/listing-card";
import { EmptyState } from "@/components/ui";
import type { CatalogListing } from "@/lib/listings/types";

export function HomeFeaturedSegment({
  title,
  description,
  items,
  viewAllHref,
  viewAllLabel,
  emptyTitle,
  emptyCta,
  showCreci = false,
}: {
  title: string;
  description: string;
  items: CatalogListing[];
  viewAllHref: string;
  viewAllLabel: string;
  emptyTitle: string;
  emptyCta: string;
  showCreci?: boolean;
}) {
  return (
    <section
      aria-labelledby={`feat-${viewAllHref.replace(/\W/g, "")}`}
      className="section-compact border-b border-line"
    >
      <div className="ds-container">
        <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <h2
              id={`feat-${viewAllHref.replace(/\W/g, "")}`}
              className="font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl"
            >
              {title}
            </h2>
            <p className="mt-2 text-base text-ink-muted">{description}</p>
          </div>
          <Link
            href={viewAllHref}
            className="inline-flex min-h-11 items-center text-base font-semibold text-brand-green underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green"
          >
            {viewAllLabel}
          </Link>
        </div>

        {items.length === 0 ? (
          <EmptyState
            title={emptyTitle}
            description="Volte em breve ou explore o catálogo completo."
            action={
              <Link
                href={viewAllHref}
                className="inline-flex min-h-11 items-center font-semibold text-brand-green underline-offset-4 hover:underline"
              >
                {emptyCta}
              </Link>
            }
          />
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item, i) => (
              <ListingCard
                key={item.id}
                listing={item}
                priority={i === 0}
                showCreci={showCreci}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
