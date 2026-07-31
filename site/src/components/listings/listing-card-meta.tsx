import {
  CategoryBadge,
  StatusBadge,
} from "@/components/ui";
import {
  isDemoListing,
  listingCategoryLabel,
  listingLocationLabel,
  listingPrimaryFacts,
  type ListingFact,
} from "@/lib/listings/listing-display";
import type { CatalogListing } from "@/lib/listings/types";
import { cn } from "@/lib/cn";

/** Discrete DEMO marker — text label, not a colorful status chip. */
export function DemoListingMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex min-h-7 items-center rounded-sm border border-line px-2.5 py-1 text-[0.6875rem] font-semibold uppercase tracking-wide text-ink-muted",
        className,
      )}
    >
      Demo
    </span>
  );
}

/**
 * Category + optional reserved status + optional DEMO.
 * At most one commercial status chip; DEMO is a separate data label.
 */
export function ListingCardBadges({
  listing,
  className,
}: {
  listing: CatalogListing;
  className?: string;
}) {
  const isMachine = listing.listingType === "machine";
  const reserved = listing.commercialStatus === "reserved";
  const demo = isDemoListing(listing);

  return (
    <div className={cn("flex flex-wrap items-center gap-2", className)}>
      <CategoryBadge
        listingType={isMachine ? "machine" : "rural_property"}
        label={listingCategoryLabel(listing)}
      />
      {reserved ? <StatusBadge status="reserved" /> : null}
      {demo ? <DemoListingMark /> : null}
    </div>
  );
}

export function ListingLocation({
  listing,
  className,
}: {
  listing: CatalogListing;
  className?: string;
}) {
  const location = listingLocationLabel(listing);
  if (!location) return null;
  return (
    <p className={cn("text-base text-ink-muted", className)}>{location}</p>
  );
}

/** Specs with explicit separators — never run together as one word. */
export function ListingFactsRow({
  listing,
  className,
}: {
  listing: CatalogListing;
  className?: string;
}) {
  const facts = listingPrimaryFacts(listing).slice(0, 2);
  if (facts.length === 0) return null;
  return <ListingFactsList facts={facts} className={className} />;
}

export function ListingFactsList({
  facts,
  className,
}: {
  facts: ListingFact[];
  className?: string;
}) {
  return (
    <ul
      className={cn(
        "flex flex-wrap items-baseline gap-x-2 gap-y-1 text-base text-ink-muted",
        className,
      )}
    >
      {facts.map((fact, i) => (
        <li key={`${fact.label}-${fact.value}`} className="inline-flex items-baseline gap-x-2">
          {i > 0 ? (
            <span aria-hidden className="select-none text-line">
              ·
            </span>
          ) : null}
          <span>
            <span className="sr-only">{fact.label}: </span>
            {fact.label === "Ano" ? `Ano ${fact.value}` : fact.value}
          </span>
        </li>
      ))}
    </ul>
  );
}
