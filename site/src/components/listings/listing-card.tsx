import Link from "next/link";
import {
  Card,
  CardMedia,
  CardTitle,
  StatusBadge,
} from "@/components/ui";
import { ListingCoverImage } from "@/components/listings/listing-cover-image";
import {
  ListingFactsRow,
  ListingLocation,
} from "@/components/listings/listing-card-meta";
import { ListingPhotoPlaceholder } from "@/components/listings/listing-photo-placeholder";
import { ListingPriceDisplay } from "@/components/listings/listing-price-display";
import { listingDisplayTitle } from "@/lib/listings/listing-display";
import type { CatalogListing } from "@/lib/listings/types";

export function ListingCard({
  listing,
  priority = false,
}: {
  listing: CatalogListing;
  priority?: boolean;
  /** Accepted for call-site compat; CRECI lives on detail / footer only. */
  showCreci?: boolean;
}) {
  const isMachine = listing.listingType === "machine";
  const variant = isMachine ? "machine" : "rural-property";
  const reserved = listing.commercialStatus === "reserved";
  const title = listingDisplayTitle(listing);

  return (
    <Card variant={variant} className="listing-product-card h-full">
      <Link
        href={listing.detailHref}
        className="flex h-full flex-col text-ink no-underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green"
      >
        <CardMedia
          aspect="card"
          className={
            isMachine
              ? "rounded-none bg-machine-soft"
              : "rounded-none bg-rural-soft"
          }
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
            />
          )}
          {reserved ? (
            <div className="absolute left-3 top-3 z-10">
              <StatusBadge status="reserved" />
            </div>
          ) : null}
        </CardMedia>
        <div className="listing-product-card__body">
          <CardTitle className="line-clamp-2 text-base font-semibold text-ink underline-offset-4 group-hover:underline motion-reduce:group-hover:no-underline sm:text-lg">
            {title}
          </CardTitle>
          <ListingPriceDisplay
            priceLabel={listing.priceLabel}
            originalPriceLabel={listing.originalPriceLabel}
            discountPercent={listing.discountPercent}
            size="card"
          />
          <ListingLocation listing={listing} className="text-sm" />
          <ListingFactsRow listing={listing} className="text-sm" />
        </div>
      </Link>
    </Card>
  );
}
