import { NextResponse } from "next/server";
import {
  SEARCH_QUERY_MIN_CHARS,
  SEARCH_RESULTS_PER_GROUP,
} from "@/lib/listings/constants";
import { searchPublicListings } from "@/lib/listings/queries";

export const dynamic = "force-dynamic";

/**
 * Public predictive search — anon Supabase client inside searchPublicListings.
 * Never uses elevated DB credentials.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") ?? "").trim();

  if (q.length < SEARCH_QUERY_MIN_CHARS) {
    return NextResponse.json({
      q,
      rural: [],
      machines: [],
    });
  }

  const result = await searchPublicListings(q, SEARCH_RESULTS_PER_GROUP);
  return NextResponse.json({
    q,
    rural: result.rural.map(serializeHit),
    machines: result.machines.map(serializeHit),
  });
}

function serializeHit(item: {
  id: string;
  title: string;
  detailHref: string;
  priceLabel: string;
  city: string;
  state: string;
  listingType: string;
  categoryName: string | null;
  cover: { signedUrl: string | null; alt: string };
  rural: { propertyTypeLabel: string | null } | null;
  machine: { brandName: string | null; model: string | null } | null;
}) {
  return {
    id: item.id,
    title: item.title,
    href: item.detailHref,
    priceLabel: item.priceLabel,
    location: [item.city, item.state].filter(Boolean).join(", "),
    listingType: item.listingType,
    category:
      item.listingType === "machine"
        ? item.categoryName
        : item.rural?.propertyTypeLabel ?? item.categoryName,
    brandModel:
      item.listingType === "machine"
        ? [item.machine?.brandName, item.machine?.model]
            .filter(Boolean)
            .join(" ")
        : null,
    coverUrl: item.cover.signedUrl,
    coverAlt: item.cover.alt,
  };
}
