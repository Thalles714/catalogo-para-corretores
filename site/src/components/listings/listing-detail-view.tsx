import Link from "next/link";
import { StatusBadge, WhatsAppButton } from "@/components/ui";
import { CatalogBreadcrumb } from "@/components/listings/catalog-breadcrumb";
import { ListingDescription } from "@/components/listings/listing-description";
import { ListingGallery } from "@/components/listings/listing-gallery";
import { ListingJsonLd } from "@/components/listings/listing-json-ld";
import { ListingRelated } from "@/components/listings/listing-related";
import { ListingSpecs } from "@/components/listings/listing-specs";
import { DemoListingMark } from "@/components/listings/listing-card-meta";
import { ListingPriceDisplay } from "@/components/listings/listing-price-display";
import { CRECI_DISPLAY } from "@/lib/listings/constants";
import type { DetailListing } from "@/lib/listings/detail-types";
import type { CatalogListing } from "@/lib/listings/types";
import {
  relatedCatalogMoreHref,
  relatedCatalogMoreLabel,
} from "@/lib/listings/related-links";
import { siteContent } from "@/data/site-content";

export function ListingDetailView({
  listing,
  related,
}: {
  listing: DetailListing;
  related: CatalogListing[];
}) {
  const isMachine = listing.listingType === "machine";
  const isSold = listing.commercialStatus === "sold";
  const catalogLabel = isMachine ? "Máquinas" : "Fazendas e sítios";
  const ctaLabel = isMachine
    ? siteContent.whatsapp.machineDetailCta
    : siteContent.whatsapp.ruralDetailCta;

  return (
    <main className="ds-container section-catalog pb-16 sm:pb-24">
      <ListingJsonLd listing={listing} />

      <CatalogBreadcrumb
        items={[
          { href: "/", label: "Início" },
          { href: listing.catalogHref, label: catalogLabel },
          { label: listing.displayTitle, current: true },
        ]}
      />

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {listing.commercialStatus !== "available" ? (
          <StatusBadge status={listing.commercialStatus} />
        ) : null}
        {listing.isDemo ? <DemoListingMark /> : null}
      </div>

      <h1 className="mt-4 max-w-4xl font-display text-3xl font-bold tracking-tight text-pretty text-ink sm:text-4xl lg:text-5xl">
        {listing.displayTitle}
      </h1>
      {listing.locationLabel ? (
        <p className="mt-3 text-base text-ink-muted sm:text-lg">
          {listing.locationLabel}
        </p>
      ) : null}

      <div className="mt-10 grid min-w-0 gap-10 lg:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)] lg:items-start lg:gap-12">
        <ListingGallery
          photos={listing.photos}
          variant={isMachine ? "machine" : "rural"}
          title={listing.displayTitle}
        />

        <aside className="flex min-w-0 flex-col gap-6 border-t border-line pt-6 lg:sticky lg:top-28 lg:border-t-0 lg:border-l lg:border-line/80 lg:pt-0 lg:pl-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.08em] text-ink-muted">
              Preço
            </p>
            <div className="mt-2">
              <ListingPriceDisplay
                priceLabel={listing.priceLabel}
                originalPriceLabel={listing.originalPriceLabel}
                discountPercent={listing.discountPercent}
                size="detail"
              />
            </div>
          </div>

          {listing.commercialStatus !== "available" ? (
            <p className="text-base font-medium text-ink">
              Situação:{" "}
              {listing.commercialStatus === "reserved"
                ? "Reservado"
                : "Vendido"}
            </p>
          ) : (
            <p className="text-base text-ink-muted">Situação: Disponível</p>
          )}

          {listing.highlights.length > 0 ? (
            <dl className="space-y-4 border-t border-line/80 pt-5">
              {listing.highlights.map((item) => (
                <div key={`${item.label}-${item.value}`} className="min-w-0">
                  <dt className="text-sm text-ink-muted">{item.label}</dt>
                  <dd className="mt-1 break-words text-base font-medium text-ink">
                    {item.value}
                  </dd>
                </div>
              ))}
            </dl>
          ) : null}

          {!isMachine ? (
            <p className="text-xs text-ink-muted">{CRECI_DISPLAY}</p>
          ) : null}

          <div className="flex flex-col gap-3 border-t border-line/80 pt-5">
            <WhatsAppButton
              size="lg"
              source="listing-detail"
              variant="orange"
              className="w-full"
              whatsappDigits={listing.whatsappDigits}
              listing={{
                title: listing.title,
                listingType: listing.listingType,
                slug: listing.slug,
                id: listing.id,
                commercialStatus: listing.commercialStatus,
                whatsappDigits: listing.whatsappDigits,
              }}
            >
              {isSold ? "WhatsApp" : ctaLabel}
            </WhatsAppButton>
            <Link
              href={listing.catalogHref}
              className="inline-flex min-h-11 items-center justify-center text-sm font-semibold text-ink-muted no-underline underline-offset-4 hover:text-ink hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green"
            >
              {listing.catalogLabel}
            </Link>
          </div>
        </aside>
      </div>

      <div className="mt-14 space-y-0 sm:mt-16">
        <ListingDescription text={listing.description} />
        <ListingSpecs items={listing.specs} />
        <ListingRelated
          items={related}
          showCreci={!isMachine}
          moreHref={relatedCatalogMoreHref(listing)}
          moreLabel={relatedCatalogMoreLabel(listing)}
        />
      </div>
    </main>
  );
}
