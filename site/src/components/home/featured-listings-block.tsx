import Link from "next/link";
import { EmptyState, WhatsAppButton, buttonClassName } from "@/components/ui";
import { FeaturedListingCard } from "@/components/listings/featured-listing-card";
import { ListingCard } from "@/components/listings/listing-card";
import { siteContent } from "@/data/site-content";
import {
  FEATURED_HOME_LIMIT,
  featuredGridClassName,
  featuredLayoutMode,
} from "@/lib/listings/featured-layout";
import type { CatalogListing } from "@/lib/listings/types";

export function FeaturedListingsBlock({
  listings,
  catalogHref,
  titleId,
  title,
  description,
  emptyTitle,
  emptyDescription,
  emptyCta,
  viewAllLabel = "Ver todos",
  showCreci = false,
  hideHeader = false,
}: {
  listings: CatalogListing[];
  catalogHref: string;
  titleId: string;
  title: string;
  description: string;
  emptyTitle: string;
  emptyDescription: string;
  emptyCta: string;
  viewAllLabel?: string;
  showCreci?: boolean;
  /** When parent already provides section heading (e.g. unified featured). */
  hideHeader?: boolean;
}) {
  const visible = listings.slice(0, FEATURED_HOME_LIMIT);
  const mode = featuredLayoutMode(visible.length);

  return (
    <div>
      {!hideHeader ? (
        <div className="mb-8 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <h2
              id={titleId}
              className="font-display text-2xl font-semibold tracking-tight sm:text-3xl"
            >
              {title}
            </h2>
            <p className="mt-2 text-base text-ink-muted">{description}</p>
          </div>
          {mode !== "empty" ? (
            <Link
              href={catalogHref}
              className="min-h-11 inline-flex items-center text-base font-semibold text-brand-green underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green"
            >
              {viewAllLabel}
            </Link>
          ) : null}
        </div>
      ) : null}

      {mode === "empty" ? (
        <EmptyState
          title={emptyTitle}
          description={emptyDescription}
          className="border-0 py-6"
          action={
            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
              <Link
                href={catalogHref}
                className={buttonClassName({
                  variant: "secondary",
                  className: "w-full sm:w-auto",
                })}
              >
                {emptyCta}
              </Link>
              <WhatsAppButton
                size="md"
                source="featured-empty"
                className="w-full sm:w-auto"
                genericMessage={siteContent.whatsapp.home}
              >
                {siteContent.cta.whatsapp}
              </WhatsAppButton>
            </div>
          }
        />
      ) : mode === "one" ? (
        <FeaturedListingCard listing={visible[0]!} showCreci={showCreci} />
      ) : (
        <div className={featuredGridClassName(visible.length)}>
          {visible.map((item, i) => (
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
  );
}
