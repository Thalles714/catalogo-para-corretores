import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ListingDetailView } from "@/components/listings/listing-detail-view";
import { SiteShell } from "@/components/site/site-shell";
import {
  buildDetailDescription,
} from "@/lib/listings/detail-mappers";
import {
  fetchPublishedListingDetail,
  fetchRelatedListings,
} from "@/lib/listings/queries";
import { absoluteUrl } from "@/lib/site-url";

/** Keep in sync with PUBLIC_LISTINGS_REVALIDATE_SEC */
export const revalidate = 60;

type PageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const listing = await fetchPublishedListingDetail(slug, "rural_property");
  if (!listing) {
    return {
      title: "Anúncio não encontrado",
      robots: { index: false, follow: false },
    };
  }

  const description = buildDetailDescription(listing);
  const ogImage = listing.cover.signedUrl;
  const sold = listing.commercialStatus === "sold";

  return {
    title: listing.displayTitle,
    description,
    alternates: { canonical: absoluteUrl(listing.detailHref) },
    robots: sold
      ? { index: false, follow: true }
      : { index: true, follow: true },
    openGraph: {
      title: listing.displayTitle,
      description,
      url: absoluteUrl(listing.detailHref),
      type: "website",
      locale: "pt_BR",
      images: ogImage
        ? [{ url: ogImage, alt: listing.cover.alt }]
        : undefined,
    },
  };
}

export default async function FazendaDetailPage({ params }: PageProps) {
  const { slug } = await params;
  const listing = await fetchPublishedListingDetail(slug, "rural_property");
  if (!listing) notFound();

  const related = await fetchRelatedListings(listing, 3);

  return (
    <SiteShell>
      <ListingDetailView listing={listing} related={related} />
    </SiteShell>
  );
}
