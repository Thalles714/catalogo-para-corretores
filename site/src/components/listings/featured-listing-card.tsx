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
 * Featured Home card — same bordered box as catalog cards, larger type.
 */
export function FeaturedListingCard({
  listing,
}: {
  listing: CatalogListing;
  showCreci?: boolean;
}) {
  const isMachine = listing.listingType === "machine";
  const reserved = listing.commercialStatus === "reserved";
  const title = listingDisplayTitle(listing);

  return (
    <article
      className={cn(
        "listing-product-card group mx-auto w-full max-w-xl transition-transform duration-200 ease-out active:scale-[0.99] motion-reduce:transition-none motion-reduce:active:scale-100 lg:max-w-2xl",
      )}
      data-listing-type={isMachine ? "machine" : "rural-property"}
    >
      <Link
        href={listing.detailHref}
        className="flex flex-col text-ink no-underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green"
      >
        <div
          className={cn(
            "relative aspect-[4/3] w-full overflow-hidden",
            isMachine ? "bg-machine-soft" : "bg-rural-soft",
          )}
        >
          {listing.cover.signedUrl ? (
            <ListingCoverImage
              src={listing.cover.signedUrl}
              alt={listing.cover.alt}
              priority
              variant={isMachine ? "machine" : "rural"}
            />
          ) : (
            <ListingPhotoPlaceholder
              variant={isMachine ? "machine" : "rural"}
              className="absolute inset-0 min-h-0"
            />
          )}
          {reserved ? (
            <div className="absolute left-3 top-3 z-10">
              <StatusBadge status="reserved" />
            </div>
          ) : null}
        </div>
        <div className="listing-product-card__body">
          <h3 className="text-pretty text-2xl font-semibold text-ink underline-offset-4 group-hover:underline motion-reduce:group-hover:no-underline sm:text-3xl">
            {title}
          </h3>
          <ListingPriceDisplay
            priceLabel={listing.priceLabel}
            originalPriceLabel={listing.originalPriceLabel}
            discountPercent={listing.discountPercent}
            size="card"
          />
          <ListingLocation listing={listing} />
          <ListingFactsRow listing={listing} />
        </div>
      </Link>
    </article>
  );
}
