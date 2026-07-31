import type { DetailListing } from "@/lib/listings/detail-types";
import { absoluteUrl } from "@/lib/site-url";

/**
 * Product JSON-LD for public detail pages.
 * Only real fields; no reviews, ratings, or invented stock.
 */
export function ListingJsonLd({ listing }: { listing: DetailListing }) {
  const availability =
    listing.commercialStatus === "available"
      ? "https://schema.org/InStock"
      : listing.commercialStatus === "reserved"
        ? "https://schema.org/LimitedAvailability"
        : "https://schema.org/SoldOut";

  const image = listing.photos
    .map((p) => p.signedUrl)
    .filter((url): url is string => Boolean(url));

  const data: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: listing.displayTitle,
    description:
      listing.description?.replace(/\s+/g, " ").trim().slice(0, 300) ||
      undefined,
    url: absoluteUrl(listing.detailHref),
    category:
      listing.listingType === "machine"
        ? listing.categoryName ?? "Máquina agrícola"
        : listing.rural?.propertyTypeLabel ?? "Imóvel rural",
  };

  if (image.length > 0) data.image = image;

  if (listing.listingType === "machine" && listing.machine?.brandName) {
    data.brand = {
      "@type": "Brand",
      name: listing.machine.brandName,
    };
    if (listing.machine.model) data.model = listing.machine.model;
  }

  if (listing.commercialStatus !== "sold" && listing.priceCents != null) {
    const currentCents =
      listing.discountCents > 0 && listing.discountCents < listing.priceCents
        ? listing.priceCents - listing.discountCents
        : listing.priceCents;
    data.offers = {
      "@type": "Offer",
      priceCurrency: "BRL",
      price: (currentCents / 100).toFixed(2),
      availability,
      url: absoluteUrl(listing.detailHref),
    };
  } else if (listing.commercialStatus === "sold") {
    data.offers = {
      "@type": "Offer",
      availability,
      url: absoluteUrl(listing.detailHref),
    };
  }

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
    />
  );
}
