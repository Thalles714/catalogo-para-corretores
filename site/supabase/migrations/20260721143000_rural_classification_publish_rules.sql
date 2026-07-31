-- Rural property_type is the sole classification. category_id is retained only
-- as legacy metadata, so a rural listing must never be blocked by a hidden
-- category decision.
CREATE OR REPLACE FUNCTION public.listing_publish_validation_errors(p_listing_id uuid)
RETURNS text[]
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  listing public.listings%ROWTYPE;
  errors text[] := ARRAY[]::text[];
BEGIN
  SELECT * INTO listing FROM public.listings WHERE id = p_listing_id;
  IF NOT FOUND THEN RETURN ARRAY['listing_not_found']; END IF;
  IF btrim(listing.title) = '' THEN errors := errors || 'title_required'; END IF;
  IF btrim(listing.slug) = '' THEN errors := errors || 'slug_required'; END IF;
  IF btrim(listing.description) = '' THEN errors := errors || 'description_required'; END IF;
  IF btrim(listing.city) = '' THEN errors := errors || 'city_required'; END IF;
  IF NOT listing.is_price_on_request AND listing.price_cents IS NULL THEN
    errors := errors || 'price_required_or_on_request';
  END IF;

  IF listing.listing_type = 'machine'::public.listing_type THEN
    IF listing.category_id IS NULL THEN errors := errors || 'category_required'; END IF;
    IF NOT EXISTS (SELECT 1 FROM public.machine_details WHERE listing_id = listing.id) THEN
      errors := errors || 'machine_details_required';
    END IF;
  ELSIF NOT EXISTS (
    SELECT 1 FROM public.rural_property_details
    WHERE listing_id = listing.id AND area_hectares > 0
  ) THEN
    errors := errors || 'rural_property_details_required';
  END IF;
  RETURN errors;
END;
$$;
