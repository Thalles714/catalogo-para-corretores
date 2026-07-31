-- Listing discount amount (cents). List price stays in price_cents.
-- Current catalog price = price_cents - discount_cents when discount is set.
-- Example: price 10000 + discount 1000 → show R$100 struck, R$90 current, -10%.

ALTER TABLE public.listings
  ADD COLUMN IF NOT EXISTS discount_cents bigint NOT NULL DEFAULT 0;

ALTER TABLE public.listings
  DROP CONSTRAINT IF EXISTS listings_discount_cents_nonneg;

ALTER TABLE public.listings
  ADD CONSTRAINT listings_discount_cents_nonneg
  CHECK (discount_cents >= 0);

COMMENT ON COLUMN public.listings.discount_cents IS
  'Discount amount in cents off price_cents. 0 = no discount. Must be < price_cents when both set.';
