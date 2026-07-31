import { cn } from "@/lib/cn";

/** Current price + optional struck original + discount % (catalog / detail). */
export function ListingPriceDisplay({
  priceLabel,
  originalPriceLabel = null,
  discountPercent = null,
  size = "card",
  className,
}: {
  priceLabel: string;
  originalPriceLabel?: string | null;
  discountPercent?: number | null;
  size?: "card" | "detail" | "compact";
  className?: string;
}) {
  const hasDiscount =
    Boolean(originalPriceLabel) &&
    typeof discountPercent === "number" &&
    discountPercent > 0;

  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-x-3 gap-y-2",
        className,
      )}
    >
      <p
        className={cn(
          "font-bold tabular-nums leading-none text-brand-green",
          size === "detail" && "text-3xl sm:text-4xl",
          size === "card" && "text-lg sm:text-xl",
          size === "compact" && "text-base",
          hasDiscount && "text-brand-orange",
        )}
      >
        {priceLabel}
      </p>
      {hasDiscount ? (
        <div className="flex items-center gap-x-2.5">
          <p
            className={cn(
              "tabular-nums leading-none text-ink-muted line-through",
              size === "detail" && "text-base sm:text-lg",
              size === "card" && "text-sm sm:text-[0.9375rem]",
              size === "compact" && "text-xs",
            )}
          >
            {originalPriceLabel}
          </p>
          <span
            className={cn(
              "inline-flex shrink-0 items-center justify-center rounded-md bg-brand-orange-soft font-semibold tabular-nums leading-none text-rural",
              size === "detail" && "min-h-7 px-2.5 text-sm",
              size === "card" && "min-h-6 px-2 text-xs",
              size === "compact" && "min-h-5 px-1.5 text-[0.6875rem]",
            )}
          >
            −{discountPercent}%
          </span>
        </div>
      ) : null}
    </div>
  );
}
