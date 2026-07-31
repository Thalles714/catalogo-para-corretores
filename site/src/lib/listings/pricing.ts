import { formatPriceLabel } from "@/lib/listings/mappers";

/** Resolved catalog/detail pricing from list price + discount amount. */
export type ListingPricing = {
  /** List / original price in cents (admin "Preço"). */
  listPriceCents: number | null;
  /** Amount off list price in cents. */
  discountCents: number;
  /** Price after discount (or list when no discount). */
  currentPriceCents: number | null;
  /** Primary label shown as the current price. */
  priceLabel: string;
  /** Struck-through original when discount applies. */
  originalPriceLabel: string | null;
  /** Rounded percent off, e.g. 10 for -10%. */
  discountPercent: number | null;
};

/**
 * price_cents = product price (R$100).
 * discount_cents = discount amount (R$10).
 * → current R$90, original struck R$100, badge -10%.
 */
export function resolveListingPricing(
  priceCents: number | null | undefined,
  discountCents: number | null | undefined,
): ListingPricing {
  const discount =
    typeof discountCents === "number" &&
    Number.isFinite(discountCents) &&
    discountCents > 0
      ? Math.floor(discountCents)
      : 0;

  if (priceCents == null || !Number.isFinite(priceCents)) {
    return {
      listPriceCents: null,
      discountCents: 0,
      currentPriceCents: null,
      priceLabel: formatPriceLabel(null),
      originalPriceLabel: null,
      discountPercent: null,
    };
  }

  const list = Math.floor(priceCents);
  if (discount <= 0 || discount >= list) {
    return {
      listPriceCents: list,
      discountCents: 0,
      currentPriceCents: list,
      priceLabel: formatPriceLabel(list),
      originalPriceLabel: null,
      discountPercent: null,
    };
  }

  const current = list - discount;
  const percent = Math.round((discount / list) * 100);

  return {
    listPriceCents: list,
    discountCents: discount,
    currentPriceCents: current,
    priceLabel: formatPriceLabel(current),
    originalPriceLabel: formatPriceLabel(list),
    discountPercent: percent > 0 ? percent : null,
  };
}
