import type { ListingSpecItem } from "@/lib/listings/detail-types";
import { cn } from "@/lib/cn";

export function ListingSpecs({
  items,
  title = "Especificações",
}: {
  items: ListingSpecItem[];
  title?: string;
}) {
  if (items.length === 0) return null;

  return (
    <section
      aria-labelledby="listing-specs-title"
      className="mt-10 border-t border-line pt-10 sm:mt-12 sm:pt-12"
    >
      <h2
        id="listing-specs-title"
        className="font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl"
      >
        {title}
      </h2>
      <dl
        className={cn(
          "mt-6 max-w-3xl grid gap-x-8 gap-y-0 border-y border-line",
          items.length > 4 ? "sm:grid-cols-2" : "grid-cols-1",
        )}
      >
        {items.map((item) => (
          <div
            key={`${item.label}-${item.value}`}
            className="grid min-w-0 grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] gap-3 border-b border-line py-3.5 last:border-b-0 sm:[&:nth-last-child(-n+2)]:border-b-0"
          >
            <dt className="min-w-0 text-base text-ink-muted">{item.label}</dt>
            <dd className="min-w-0 break-words text-base font-medium text-ink">
              {item.value}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
