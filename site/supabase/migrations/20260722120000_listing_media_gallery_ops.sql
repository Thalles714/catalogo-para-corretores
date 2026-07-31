-- Part 5.2 / Block 4 / Phase 4.4: cover + reorder RPCs, photo cap, audit labels.
-- Does NOT implement delete, orphan jobs, publish photo gate, or Block 8 version unification.

ALTER TYPE public.admin_activity_action
  ADD VALUE IF NOT EXISTS 'listing_photo_cover_changed';

ALTER TYPE public.admin_activity_action
  ADD VALUE IF NOT EXISTS 'listing_photos_reordered';

-- Explicit product decision (Phase 4.4): single cap for machine and rural listings.
CREATE OR REPLACE FUNCTION public.listing_photo_max_count()
RETURNS integer
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT 15;
$$;

COMMENT ON FUNCTION public.listing_photo_max_count() IS
  'Phase 4.4: max listing_photos rows per listing (machines and rural share 15).';

REVOKE ALL ON FUNCTION public.listing_photo_max_count() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.listing_photo_max_count() TO authenticated, anon;

-- Harden append with the same cap (consume 4.3 RPC; do not change Storage flow).
CREATE OR REPLACE FUNCTION public.append_listing_photo(
  p_listing_id uuid,
  p_photo_id uuid,
  p_storage_path text,
  p_alt_text text DEFAULT NULL
)
RETURNS TABLE (
  ok boolean,
  reason text,
  photo_id uuid,
  photo_position integer,
  is_cover boolean,
  alt_text text
)
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  current_listing public.listings%ROWTYPE;
  next_position integer;
  cover boolean;
  cleaned_alt text;
  inserted public.listing_photos%ROWTYPE;
  photo_count integer;
BEGIN
  IF NOT public.can_manage_catalog() THEN
    RETURN QUERY SELECT
      false, 'forbidden'::text, NULL::uuid, NULL::integer, NULL::boolean, NULL::text;
    RETURN;
  END IF;

  IF p_listing_id IS NULL
    OR p_photo_id IS NULL
    OR p_storage_path IS NULL
    OR btrim(p_storage_path) = '' THEN
    RETURN QUERY SELECT
      false, 'validation'::text, NULL::uuid, NULL::integer, NULL::boolean, NULL::text;
    RETURN;
  END IF;

  IF NOT public.listing_photo_storage_path_is_valid(p_listing_id, p_storage_path) THEN
    RETURN QUERY SELECT
      false, 'invalid_path'::text, NULL::uuid, NULL::integer, NULL::boolean, NULL::text;
    RETURN;
  END IF;

  IF p_storage_path !~ (
    '^'
    || p_listing_id::text
    || '/'
    || p_photo_id::text
    || '\.(jpg|jpeg|png|webp)$'
  ) THEN
    RETURN QUERY SELECT
      false, 'invalid_path'::text, NULL::uuid, NULL::integer, NULL::boolean, NULL::text;
    RETURN;
  END IF;

  cleaned_alt := nullif(btrim(coalesce(p_alt_text, '')), '');
  IF cleaned_alt IS NOT NULL AND char_length(cleaned_alt) > 180 THEN
    RETURN QUERY SELECT
      false, 'validation'::text, NULL::uuid, NULL::integer, NULL::boolean, NULL::text;
    RETURN;
  END IF;

  SELECT * INTO current_listing
  FROM public.listings
  WHERE id = p_listing_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT
      false, 'not_found'::text, NULL::uuid, NULL::integer, NULL::boolean, NULL::text;
    RETURN;
  END IF;

  IF current_listing.publication_status = 'archived'::public.publication_status THEN
    RETURN QUERY SELECT
      false, 'archived'::text, NULL::uuid, NULL::integer, NULL::boolean, NULL::text;
    RETURN;
  END IF;

  SELECT count(*)::integer
  INTO photo_count
  FROM public.listing_photos p
  WHERE p.listing_id = p_listing_id;

  IF photo_count >= public.listing_photo_max_count() THEN
    RETURN QUERY SELECT
      false, 'limit_reached'::text, NULL::uuid, NULL::integer, NULL::boolean, NULL::text;
    RETURN;
  END IF;

  SELECT coalesce(max(p.position), -1) + 1
  INTO next_position
  FROM public.listing_photos p
  WHERE p.listing_id = p_listing_id;

  cover := (next_position = 0);

  BEGIN
    INSERT INTO public.listing_photos (
      id, listing_id, storage_path, position, is_cover, alt_text
    ) VALUES (
      p_photo_id,
      p_listing_id,
      p_storage_path,
      next_position,
      cover,
      coalesce(cleaned_alt, '')
    )
    RETURNING * INTO inserted;
  EXCEPTION
    WHEN unique_violation THEN
      RETURN QUERY SELECT
        false, 'conflict'::text, NULL::uuid, NULL::integer, NULL::boolean, NULL::text;
      RETURN;
  END;

  RETURN QUERY SELECT
    true,
    NULL::text,
    inserted.id,
    inserted.position,
    inserted.is_cover,
    inserted.alt_text;
END;
$$;

CREATE OR REPLACE FUNCTION public.set_listing_photo_cover(
  p_listing_id uuid,
  p_photo_id uuid
)
RETURNS TABLE (
  ok boolean,
  reason text,
  photo_id uuid
)
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  current_listing public.listings%ROWTYPE;
  target public.listing_photos%ROWTYPE;
BEGIN
  IF NOT public.can_manage_catalog() THEN
    RETURN QUERY SELECT false, 'forbidden'::text, NULL::uuid;
    RETURN;
  END IF;

  IF p_listing_id IS NULL OR p_photo_id IS NULL THEN
    RETURN QUERY SELECT false, 'validation'::text, NULL::uuid;
    RETURN;
  END IF;

  SELECT * INTO current_listing
  FROM public.listings
  WHERE id = p_listing_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT false, 'not_found'::text, NULL::uuid;
    RETURN;
  END IF;

  IF current_listing.publication_status = 'archived'::public.publication_status THEN
    RETURN QUERY SELECT false, 'archived'::text, NULL::uuid;
    RETURN;
  END IF;

  SELECT * INTO target
  FROM public.listing_photos
  WHERE id = p_photo_id
    AND listing_id = p_listing_id
  FOR UPDATE;

  IF NOT FOUND THEN
    -- Stale UI / wrong listing / deleted elsewhere — treat as gallery conflict.
    RETURN QUERY SELECT false, 'conflict'::text, NULL::uuid;
    RETURN;
  END IF;

  IF target.is_cover THEN
    RETURN QUERY SELECT true, NULL::text, target.id;
    RETURN;
  END IF;

  UPDATE public.listing_photos
  SET is_cover = false
  WHERE listing_id = p_listing_id
    AND is_cover = true
    AND id <> p_photo_id;

  UPDATE public.listing_photos
  SET is_cover = true
  WHERE id = p_photo_id
    AND listing_id = p_listing_id;

  RETURN QUERY SELECT true, NULL::text, p_photo_id;
END;
$$;

COMMENT ON FUNCTION public.set_listing_photo_cover(uuid, uuid) IS
  'Phase 4.4: atomically set one listing_photos row as cover under listing FOR UPDATE.';

REVOKE ALL ON FUNCTION public.set_listing_photo_cover(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.set_listing_photo_cover(uuid, uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.reorder_listing_photos(
  p_listing_id uuid,
  p_photo_ids uuid[]
)
RETURNS TABLE (
  ok boolean,
  reason text
)
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  current_listing public.listings%ROWTYPE;
  expected_count integer;
  incoming_count integer;
  matched_count integer;
  i integer;
BEGIN
  IF NOT public.can_manage_catalog() THEN
    RETURN QUERY SELECT false, 'forbidden'::text;
    RETURN;
  END IF;

  IF p_listing_id IS NULL OR p_photo_ids IS NULL THEN
    RETURN QUERY SELECT false, 'validation'::text;
    RETURN;
  END IF;

  incoming_count := coalesce(cardinality(p_photo_ids), 0);
  IF incoming_count = 0 THEN
    RETURN QUERY SELECT false, 'validation'::text;
    RETURN;
  END IF;

  -- Reject duplicates in the payload (would break contiguous positions).
  IF (
    SELECT count(DISTINCT x) FROM unnest(p_photo_ids) AS t(x)
  ) <> incoming_count THEN
    RETURN QUERY SELECT false, 'validation'::text;
    RETURN;
  END IF;

  SELECT * INTO current_listing
  FROM public.listings
  WHERE id = p_listing_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT false, 'not_found'::text;
    RETURN;
  END IF;

  IF current_listing.publication_status = 'archived'::public.publication_status THEN
    RETURN QUERY SELECT false, 'archived'::text;
    RETURN;
  END IF;

  -- Lock all current photo rows for this listing.
  PERFORM 1
  FROM public.listing_photos
  WHERE listing_id = p_listing_id
  FOR UPDATE;

  SELECT count(*)::integer
  INTO expected_count
  FROM public.listing_photos
  WHERE listing_id = p_listing_id;

  IF expected_count = 0 OR expected_count <> incoming_count THEN
    RETURN QUERY SELECT false, 'conflict'::text;
    RETURN;
  END IF;

  SELECT count(*)::integer
  INTO matched_count
  FROM public.listing_photos
  WHERE listing_id = p_listing_id
    AND id = ANY (p_photo_ids);

  IF matched_count <> expected_count THEN
    RETURN QUERY SELECT false, 'conflict'::text;
    RETURN;
  END IF;

  -- Two-phase update avoids UNIQUE(listing_id, position) collisions.
  UPDATE public.listing_photos
  SET position = position + 100000
  WHERE listing_id = p_listing_id;

  FOR i IN 1..incoming_count LOOP
    UPDATE public.listing_photos
    SET position = i - 1
    WHERE listing_id = p_listing_id
      AND id = p_photo_ids[i];
  END LOOP;

  RETURN QUERY SELECT true, NULL::text;
END;
$$;

COMMENT ON FUNCTION public.reorder_listing_photos(uuid, uuid[]) IS
  'Phase 4.4: atomically reorder listing_photos to 0..n-1; requires exact current photo id set.';

REVOKE ALL ON FUNCTION public.reorder_listing_photos(uuid, uuid[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.reorder_listing_photos(uuid, uuid[]) TO authenticated;
