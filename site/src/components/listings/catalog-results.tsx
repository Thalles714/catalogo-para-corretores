"use client";

import { ListingCard } from "@/components/listings/listing-card";
import { ListingListRow } from "@/components/listings/listing-list-row";
import { useCatalogViewModeValue } from "@/components/listings/catalog-view-toggle";
import type { CatalogListing } from "@/lib/listings/types";

export function CatalogResults({
  items,
  showCreci = false,
  priorityFirst = false,
}: {
  items: CatalogListing[];
  showCreci?: boolean;
  priorityFirst?: boolean;
}) {
  const mode = useCatalogViewModeValue();

  if (mode === "list") {
    return (
      <ul className="flex flex-col gap-6 sm:gap-8">
        {items.map((item, i) => (
          <li key={item.id}>
            <ListingListRow
              listing={item}
              priority={priorityFirst && i === 0}
              showCreci={showCreci}
            />
          </li>
        ))}
      </ul>
    );
  }

  return (
    <div className="grid gap-8 sm:grid-cols-2 sm:gap-x-8 sm:gap-y-10 lg:grid-cols-3 lg:gap-x-10 lg:gap-y-12">
      {items.map((item, i) => (
        <ListingCard
          key={item.id}
          listing={item}
          priority={priorityFirst && i === 0}
          showCreci={showCreci}
        />
      ))}
    </div>
  );
}
