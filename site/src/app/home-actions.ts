"use server";

import { HOME_RECENT_PAGE_SIZE } from "@/lib/listings/constants";
import { fetchRecentListingsPage } from "@/lib/listings/queries";
import type { CatalogListing } from "@/lib/listings/types";

export async function loadMoreRecentListingsAction(
  offset: number,
): Promise<{ items: CatalogListing[]; hasMore: boolean }> {
  const safeOffset =
    typeof offset === "number" && Number.isFinite(offset)
      ? Math.max(0, Math.floor(offset))
      : 0;
  return fetchRecentListingsPage(safeOffset, HOME_RECENT_PAGE_SIZE);
}
