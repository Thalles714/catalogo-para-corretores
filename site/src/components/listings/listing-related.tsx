import Link from "next/link";
import { ListingCard } from "@/components/listings/listing-card";
import { RelatedScrollRail } from "@/components/listings/related-scroll-rail";
import type { CatalogListing } from "@/lib/listings/types";

export function ListingRelated({
  items,
  showCreci = false,
  moreHref,
  moreLabel,
}: {
  items: CatalogListing[];
  showCreci?: boolean;
  moreHref: string;
  moreLabel: string;
}) {
  if (items.length === 0) return null;

  return (
    <section
      aria-labelledby="listing-related-title"
      className="mt-12 border-t border-line pt-12 sm:mt-16 sm:pt-14"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2
            id="listing-related-title"
            className="font-display text-xl font-semibold tracking-tight text-ink sm:text-2xl"
          >
            Outras oportunidades
          </h2>
          <p className="mt-1 text-sm text-ink-muted md:hidden">
            Deslize para ver anúncios semelhantes
          </p>
        </div>
        <Link
          href={moreHref}
          className="inline-flex min-h-11 items-center text-base font-semibold text-brand-green underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green"
        >
          {moreLabel}
        </Link>
      </div>

      <RelatedScrollRail label="Outras oportunidades — deslize ou use as setas do teclado">
        {items.map((item, i) => (
          <div
            key={item.id}
            role="listitem"
            className="w-[min(86vw,22rem)] shrink-0 snap-start"
          >
            <ListingCard
              listing={item}
              priority={i === 0}
              showCreci={showCreci}
            />
          </div>
        ))}
      </RelatedScrollRail>

      <div className="mt-6 hidden gap-6 md:grid md:grid-cols-2 lg:grid-cols-3">
        {items.map((item, i) => (
          <ListingCard
            key={item.id}
            listing={item}
            priority={i === 0}
            showCreci={showCreci}
          />
        ))}
      </div>
    </section>
  );
}
