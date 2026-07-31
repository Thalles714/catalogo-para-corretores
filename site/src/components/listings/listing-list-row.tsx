import Link from "next/link";
import { StatusBadge } from "@/components/ui";
import { ListingCoverImage } from "@/components/listings/listing-cover-image";
import {
  ListingFactsRow,
  ListingLocation,
} from "@/components/listings/listing-card-meta";
import { ListingPhotoPlaceholder } from "@/components/listings/listing-photo-placeholder";
import { ListingPriceDisplay } from "@/components/listings/listing-price-display";
import { listingDisplayTitle } from "@/lib/listings/listing-display";
import type { CatalogListing } from "@/lib/listings/types";
import { cn } from "@/lib/cn";

/**
 * Horizontal list row — same bordered box as grade cards.
 */
export function ListingListRow({
  listing,
  priority = false,
}: {
  listing: CatalogListing;
  priority?: boolean;
  showCreci?: boolean;
}) {
  const isMachine = listing.listingType === "machine";
  const reserved = listing.commercialStatus === "reserved";
  const title = listingDisplayTitle(listing);

  return (
    <article
      className={cn(
        "listing-product-card group transition-transform duration-[var(--motion-fast)] ease-[var(--ease-standard)] active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100",
      )}
      data-listing-type={isMachine ? "machine" : "rural-property"}
    >
      <Link
        href={listing.detailHref}
        className="grid gap-4 p-4 text-ink no-underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green sm:grid-cols-[11rem_minmax(0,1fr)] sm:items-center sm:gap-5 sm:p-5 lg:grid-cols-[13rem_minmax(0,1fr)_auto]"
      >
        <div
          className={cn(
            "relative aspect-[4/3] overflow-hidden rounded-md sm:min-h-[7.5rem]",
            isMachine ? "bg-machine-soft" : "bg-rural-soft",
          )}
        >
          {listing.cover.signedUrl ? (
            <ListingCoverImage
              src={listing.cover.signedUrl}
              alt={listing.cover.alt}
              priority={priority}
              variant={isMachine ? "machine" : "rural"}
            />
          ) : (
            <ListingPhotoPlaceholder
              variant={isMachine ? "machine" : "rural"}
              className="absolute inset-0 min-h-0"
            />
          )}
          {reserved ? (
            <div className="absolute left-2 top-2 z-10">
              <StatusBadge status="reserved" />
            </div>
          ) : null}
        </div>

        <div className="flex min-w-0 flex-col gap-2">
          <h2 className="line-clamp-2 text-lg font-semibold text-pretty text-ink underline-offset-4 group-hover:underline motion-reduce:group-hover:no-underline sm:text-xl">
            {title}
          </h2>
          <div className="lg:hidden">
            <ListingPriceDisplay
              priceLabel={listing.priceLabel}
              originalPriceLabel={listing.originalPriceLabel}
              discountPercent={listing.discountPercent}
              size="card"
            />
          </div>
          <ListingLocation listing={listing} className="text-sm" />
          <ListingFactsRow listing={listing} className="text-sm" />
        </div>

        <div className="hidden w-48 shrink-0 justify-self-end lg:block">
          <ListingPriceDisplay
            priceLabel={listing.priceLabel}
            originalPriceLabel={listing.originalPriceLabel}
            discountPercent={listing.discountPercent}
            size="card"
            className="justify-end"
          />
        </div>
      </Link>
    </article>
  );
}
