-- Part 5.2 / Block 3: typed, atomic draft saves.
-- A PL/pgSQL function executes in the caller's transaction: if a detail write
-- fails, the listing UPDATE is rolled back too. Each function updates listings
-- exactly once, so trg_listings_lifecycle_audit increments version once.

ALTER TABLE public.listings
  ADD COLUMN IF NOT EXISTS is_price_on_request boolean NOT NULL DEFAULT false;

-- Existing NULL prices represented "Consulte" before the explicit admin control
-- existed. Preserve that meaning for old rows rather than making them invalid.
UPDATE public.listings
SET is_price_on_request = true
WHERE price_cents IS NULL;

ALTER TABLE public.listings
  DROP CONSTRAINT IF EXISTS listings_price_request_consistency;

CREATE OR REPLACE FUNCTION public.save_machine_listing_draft(
  p_listing_id uuid,
  p_expected_version integer,
  p_title text,
  p_description text,
  p_city text,
  p_state text,
  p_price_cents bigint,
  p_is_price_on_request boolean,
  p_category_id uuid,
  p_contact_override_whatsapp_digits text,
  p_save_detail boolean,
  p_brand_id uuid DEFAULT NULL,
  p_model text DEFAULT NULL,
  p_year integer DEFAULT NULL,
  p_usage_hours integer DEFAULT NULL,
  p_power_hp integer DEFAULT NULL,
  p_traction text DEFAULT NULL,
  p_condition text DEFAULT NULL
)
RETURNS TABLE (ok boolean, reason text, version integer, listing jsonb)
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  current_listing public.listings%ROWTYPE;
  saved_listing public.listings%ROWTYPE;
BEGIN
  IF NOT public.can_manage_catalog() THEN
    RETURN QUERY SELECT false, 'forbidden'::text, NULL::integer, NULL::jsonb;
    RETURN;
  END IF;

  SELECT * INTO current_listing FROM public.listings WHERE id = p_listing_id FOR UPDATE;
  IF NOT FOUND OR current_listing.listing_type <> 'machine'::public.listing_type THEN
    RETURN QUERY SELECT false, 'not_found'::text, NULL::integer, NULL::jsonb;
    RETURN;
  END IF;
  IF current_listing.version <> p_expected_version THEN
    RETURN QUERY SELECT false, 'conflict'::text, current_listing.version, NULL::jsonb;
    RETURN;
  END IF;

  IF length(btrim(coalesce(p_title, ''))) > 180
    OR length(btrim(coalesce(p_description, ''))) > 12000
    OR length(btrim(coalesce(p_city, ''))) > 120
    OR length(btrim(coalesce(p_state, ''))) <> 2
    OR (p_price_cents IS NOT NULL AND p_price_cents < 0)
    OR (p_contact_override_whatsapp_digits IS NOT NULL AND p_contact_override_whatsapp_digits !~ '^[0-9]{10,15}$') THEN
    RETURN QUERY SELECT false, 'validation'::text, NULL::integer, NULL::jsonb;
    RETURN;
  END IF;

  IF p_save_detail AND (
    p_brand_id IS NULL OR p_year IS NULL OR p_year NOT BETWEEN 1950 AND 2100
    OR coalesce(p_model, '') !~ '^.{0,180}$'
    OR p_usage_hours IS NOT NULL AND p_usage_hours < 0
    OR p_power_hp IS NOT NULL AND p_power_hp <= 0
    OR p_traction NOT IN ('4x2', '4x4', 'unknown')
    OR p_condition NOT IN ('used', 'refurbished', 'like_new')
  ) THEN
    RETURN QUERY SELECT false, 'validation'::text, NULL::integer, NULL::jsonb;
    RETURN;
  END IF;

  UPDATE public.listings
  SET title = btrim(coalesce(p_title, '')),
      description = btrim(coalesce(p_description, '')),
      city = btrim(coalesce(p_city, '')),
      state = upper(btrim(coalesce(p_state, '')))::char(2),
      price_cents = CASE WHEN p_is_price_on_request THEN NULL ELSE p_price_cents END,
      is_price_on_request = p_is_price_on_request,
      category_id = p_category_id,
      contact_override_whatsapp_digits = p_contact_override_whatsapp_digits
  WHERE id = p_listing_id
  RETURNING * INTO saved_listing;

  IF p_save_detail THEN
    INSERT INTO public.machine_details (
      listing_id, brand_id, model, year, usage_hours, power_hp, traction, condition
    ) VALUES (
      p_listing_id, p_brand_id, btrim(coalesce(p_model, '')), p_year, p_usage_hours, p_power_hp,
      p_traction::public.machine_traction, p_condition::public.machine_condition
    )
    ON CONFLICT (listing_id) DO UPDATE SET
      brand_id = EXCLUDED.brand_id,
      model = EXCLUDED.model,
      year = EXCLUDED.year,
      usage_hours = EXCLUDED.usage_hours,
      power_hp = EXCLUDED.power_hp,
      traction = EXCLUDED.traction,
      condition = EXCLUDED.condition;
  END IF;

  RETURN QUERY SELECT true, NULL::text, saved_listing.version,
    jsonb_build_object(
      'id', saved_listing.id,
      'listing_type', saved_listing.listing_type,
      'version', saved_listing.version,
      'price_cents', saved_listing.price_cents,
      'is_price_on_request', saved_listing.is_price_on_request
    );
END;
$$;

CREATE OR REPLACE FUNCTION public.save_rural_listing_draft(
  p_listing_id uuid,
  p_expected_version integer,
  p_title text,
  p_description text,
  p_city text,
  p_state text,
  p_price_cents bigint,
  p_is_price_on_request boolean,
  p_category_id uuid,
  p_contact_override_whatsapp_digits text,
  p_save_detail boolean,
  p_property_type text DEFAULT NULL,
  p_area_hectares numeric DEFAULT NULL,
  p_has_water boolean DEFAULT NULL,
  p_has_energy boolean DEFAULT NULL,
  p_improvements text DEFAULT NULL,
  p_distance_to_city_km integer DEFAULT NULL,
  p_region_label text DEFAULT NULL
)
RETURNS TABLE (ok boolean, reason text, version integer, listing jsonb)
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  current_listing public.listings%ROWTYPE;
  saved_listing public.listings%ROWTYPE;
BEGIN
  IF NOT public.can_manage_catalog() THEN
    RETURN QUERY SELECT false, 'forbidden'::text, NULL::integer, NULL::jsonb;
    RETURN;
  END IF;

  SELECT * INTO current_listing FROM public.listings WHERE id = p_listing_id FOR UPDATE;
  IF NOT FOUND OR current_listing.listing_type <> 'rural_property'::public.listing_type THEN
    RETURN QUERY SELECT false, 'not_found'::text, NULL::integer, NULL::jsonb;
    RETURN;
  END IF;
  IF current_listing.version <> p_expected_version THEN
    RETURN QUERY SELECT false, 'conflict'::text, current_listing.version, NULL::jsonb;
    RETURN;
  END IF;

  IF length(btrim(coalesce(p_title, ''))) > 180
    OR length(btrim(coalesce(p_description, ''))) > 12000
    OR length(btrim(coalesce(p_city, ''))) > 120
    OR length(btrim(coalesce(p_state, ''))) <> 2
    OR (p_price_cents IS NOT NULL AND p_price_cents < 0)
    OR (p_contact_override_whatsapp_digits IS NOT NULL AND p_contact_override_whatsapp_digits !~ '^[0-9]{10,15}$') THEN
    RETURN QUERY SELECT false, 'validation'::text, NULL::integer, NULL::jsonb;
    RETURN;
  END IF;

  IF p_save_detail AND (
    p_property_type NOT IN ('farm', 'homestead', 'smallholding', 'other')
    OR p_area_hectares IS NULL OR p_area_hectares <= 0
    OR p_distance_to_city_km IS NOT NULL AND p_distance_to_city_km < 0
    OR length(coalesce(p_improvements, '')) > 4000
    OR length(coalesce(p_region_label, '')) > 180
  ) THEN
    RETURN QUERY SELECT false, 'validation'::text, NULL::integer, NULL::jsonb;
    RETURN;
  END IF;

  UPDATE public.listings
  SET title = btrim(coalesce(p_title, '')),
      description = btrim(coalesce(p_description, '')),
      city = btrim(coalesce(p_city, '')),
      state = upper(btrim(coalesce(p_state, '')))::char(2),
      price_cents = CASE WHEN p_is_price_on_request THEN NULL ELSE p_price_cents END,
      is_price_on_request = p_is_price_on_request,
      category_id = p_category_id,
      contact_override_whatsapp_digits = p_contact_override_whatsapp_digits
  WHERE id = p_listing_id
  RETURNING * INTO saved_listing;

  IF p_save_detail THEN
    INSERT INTO public.rural_property_details (
      listing_id, property_type, area_hectares, has_water, has_energy, improvements,
      distance_to_city_km, region_label
    ) VALUES (
      p_listing_id, p_property_type::public.rural_property_type, p_area_hectares,
      coalesce(p_has_water, false), coalesce(p_has_energy, false), btrim(coalesce(p_improvements, '')),
      p_distance_to_city_km, nullif(btrim(coalesce(p_region_label, '')), '')
    )
    ON CONFLICT (listing_id) DO UPDATE SET
      property_type = EXCLUDED.property_type,
      area_hectares = EXCLUDED.area_hectares,
      has_water = EXCLUDED.has_water,
      has_energy = EXCLUDED.has_energy,
      improvements = EXCLUDED.improvements,
      distance_to_city_km = EXCLUDED.distance_to_city_km,
      region_label = EXCLUDED.region_label;
  END IF;

  RETURN QUERY SELECT true, NULL::text, saved_listing.version,
    jsonb_build_object(
      'id', saved_listing.id,
      'listing_type', saved_listing.listing_type,
      'version', saved_listing.version,
      'price_cents', saved_listing.price_cents,
      'is_price_on_request', saved_listing.is_price_on_request
    );
END;
$$;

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
  IF listing.category_id IS NULL THEN errors := errors || 'category_required'; END IF;
  IF NOT listing.is_price_on_request AND listing.price_cents IS NULL THEN errors := errors || 'price_required_or_on_request'; END IF;
  IF listing.listing_type = 'machine'::public.listing_type THEN
    IF NOT EXISTS (SELECT 1 FROM public.machine_details WHERE listing_id = listing.id) THEN errors := errors || 'machine_details_required'; END IF;
  ELSIF NOT EXISTS (SELECT 1 FROM public.rural_property_details WHERE listing_id = listing.id) THEN
    errors := errors || 'rural_property_details_required';
  END IF;
  RETURN errors;
END;
$$;

REVOKE ALL ON FUNCTION public.save_machine_listing_draft(uuid, integer, text, text, text, text, bigint, boolean, uuid, text, boolean, uuid, text, integer, integer, integer, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.save_rural_listing_draft(uuid, integer, text, text, text, text, bigint, boolean, uuid, text, boolean, text, numeric, boolean, boolean, text, integer, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.save_machine_listing_draft(uuid, integer, text, text, text, text, bigint, boolean, uuid, text, boolean, uuid, text, integer, integer, integer, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.save_rural_listing_draft(uuid, integer, text, text, text, text, bigint, boolean, uuid, text, boolean, text, numeric, boolean, boolean, text, integer, text) TO authenticated;
