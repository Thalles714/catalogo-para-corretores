-- Allow listing photo mutations on archived listings (admin ops).
-- Keeps last_published_photo protection for published listings.
-- Public catalog signing unchanged (published-only).

CREATE OR REPLACE FUNCTION public.append_listing_photo(p_listing_id uuid, p_photo_id uuid, p_storage_path text, p_alt_text text DEFAULT NULL::text)
 RETURNS TABLE(ok boolean, reason text, photo_id uuid, photo_position integer, is_cover boolean, alt_text text)
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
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
$function$
;

CREATE OR REPLACE FUNCTION public.finalize_listing_photo_delete(p_listing_id uuid, p_photo_id uuid)
 RETURNS TABLE(ok boolean, reason text, remaining_count integer, cover_photo_id uuid, already_deleted boolean)
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE
  current_listing public.listings%ROWTYPE;
  target public.listing_photos%ROWTYPE;
  photo_count integer;
  other_listing uuid;
  new_cover uuid;
  remaining integer;
BEGIN
  IF NOT public.can_manage_catalog() THEN
    RETURN QUERY SELECT
      false, 'forbidden'::text, NULL::integer, NULL::uuid, false;
    RETURN;
  END IF;

  IF p_listing_id IS NULL OR p_photo_id IS NULL THEN
    RETURN QUERY SELECT
      false, 'validation'::text, NULL::integer, NULL::uuid, false;
    RETURN;
  END IF;

  SELECT * INTO current_listing
  FROM public.listings
  WHERE id = p_listing_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT
      false, 'not_found'::text, NULL::integer, NULL::uuid, false;
    RETURN;
  END IF;

  SELECT p.listing_id INTO other_listing
  FROM public.listing_photos p
  WHERE p.id = p_photo_id
  LIMIT 1;

  IF other_listing IS NOT NULL AND other_listing <> p_listing_id THEN
    RETURN QUERY SELECT
      false, 'photo_not_in_listing'::text, NULL::integer, NULL::uuid, false;
    RETURN;
  END IF;

  -- Lock all photos for this listing before mutate.
  PERFORM 1
  FROM public.listing_photos
  WHERE listing_id = p_listing_id
  FOR UPDATE;

  SELECT * INTO target
  FROM public.listing_photos
  WHERE id = p_photo_id
    AND listing_id = p_listing_id;

  IF NOT FOUND THEN
    SELECT count(*)::integer
    INTO remaining
    FROM public.listing_photos
    WHERE listing_id = p_listing_id;

    SELECT p.id INTO new_cover
    FROM public.listing_photos p
    WHERE p.listing_id = p_listing_id
      AND p.is_cover = true
    LIMIT 1;

    RETURN QUERY SELECT
      true, NULL::text, remaining, new_cover, true;
    RETURN;
  END IF;

  SELECT count(*)::integer
  INTO photo_count
  FROM public.listing_photos
  WHERE listing_id = p_listing_id;

  IF current_listing.publication_status = 'published'::public.publication_status
    AND photo_count <= 1 THEN
    RETURN QUERY SELECT
      false, 'last_published_photo'::text, photo_count, NULL::uuid, false;
    RETURN;
  END IF;

  DELETE FROM public.listing_photos
  WHERE id = p_photo_id
    AND listing_id = p_listing_id;

  -- Compact remaining positions to 0..n-1 preserving relative order.
  WITH ordered AS (
    SELECT
      id,
      row_number() OVER (ORDER BY position ASC, created_at ASC, id ASC) - 1 AS new_pos
    FROM public.listing_photos
    WHERE listing_id = p_listing_id
  )
  UPDATE public.listing_photos p
  SET position = ordered.new_pos + 100000
  FROM ordered
  WHERE p.id = ordered.id;

  WITH ordered AS (
    SELECT
      id,
      row_number() OVER (ORDER BY position ASC, created_at ASC, id ASC) - 1 AS new_pos
    FROM public.listing_photos
    WHERE listing_id = p_listing_id
  )
  UPDATE public.listing_photos p
  SET position = ordered.new_pos
  FROM ordered
  WHERE p.id = ordered.id;

  SELECT count(*)::integer
  INTO remaining
  FROM public.listing_photos
  WHERE listing_id = p_listing_id;

  IF remaining = 0 THEN
    RETURN QUERY SELECT true, NULL::text, 0, NULL::uuid, false;
    RETURN;
  END IF;

  -- Prefer position 0 as the single cover after compact.
  UPDATE public.listing_photos
  SET is_cover = false
  WHERE listing_id = p_listing_id
    AND is_cover = true;

  UPDATE public.listing_photos
  SET is_cover = true
  WHERE listing_id = p_listing_id
    AND position = 0;

  SELECT p.id INTO new_cover
  FROM public.listing_photos p
  WHERE p.listing_id = p_listing_id
    AND p.is_cover = true
  LIMIT 1;

  RETURN QUERY SELECT true, NULL::text, remaining, new_cover, false;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.prepare_listing_photo_delete(p_listing_id uuid, p_photo_id uuid)
 RETURNS TABLE(ok boolean, reason text, storage_path text, was_cover boolean, remaining_count integer, already_deleted boolean)
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE
  current_listing public.listings%ROWTYPE;
  target public.listing_photos%ROWTYPE;
  photo_count integer;
  other_listing uuid;
BEGIN
  IF NOT public.can_manage_catalog() THEN
    RETURN QUERY SELECT
      false, 'forbidden'::text, NULL::text, NULL::boolean, NULL::integer, false;
    RETURN;
  END IF;

  IF p_listing_id IS NULL OR p_photo_id IS NULL THEN
    RETURN QUERY SELECT
      false, 'validation'::text, NULL::text, NULL::boolean, NULL::integer, false;
    RETURN;
  END IF;

  SELECT * INTO current_listing
  FROM public.listings
  WHERE id = p_listing_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT
      false, 'not_found'::text, NULL::text, NULL::boolean, NULL::integer, false;
    RETURN;
  END IF;

  -- Photo exists on a different listing?
  SELECT p.listing_id INTO other_listing
  FROM public.listing_photos p
  WHERE p.id = p_photo_id
  LIMIT 1;

  IF other_listing IS NOT NULL AND other_listing <> p_listing_id THEN
    RETURN QUERY SELECT
      false, 'photo_not_in_listing'::text, NULL::text, NULL::boolean, NULL::integer, false;
    RETURN;
  END IF;

  SELECT * INTO target
  FROM public.listing_photos
  WHERE id = p_photo_id
    AND listing_id = p_listing_id
  FOR UPDATE;

  IF NOT FOUND THEN
    -- Idempotent UX: second delete of an already-removed photo.
    RETURN QUERY SELECT
      true, NULL::text, NULL::text, NULL::boolean, NULL::integer, true;
    RETURN;
  END IF;

  SELECT count(*)::integer
  INTO photo_count
  FROM public.listing_photos
  WHERE listing_id = p_listing_id;

  IF current_listing.publication_status = 'published'::public.publication_status
    AND photo_count <= 1 THEN
    RETURN QUERY SELECT
      false, 'last_published_photo'::text, NULL::text, NULL::boolean, photo_count, false;
    RETURN;
  END IF;

  IF NOT public.listing_photo_storage_path_is_valid(p_listing_id, target.storage_path) THEN
    RETURN QUERY SELECT
      false, 'invalid_path'::text, NULL::text, NULL::boolean, NULL::integer, false;
    RETURN;
  END IF;

  RETURN QUERY SELECT
    true,
    NULL::text,
    target.storage_path,
    target.is_cover,
    photo_count - 1,
    false;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.reorder_listing_photos(p_listing_id uuid, p_photo_ids uuid[])
 RETURNS TABLE(ok boolean, reason text)
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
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
$function$
;

CREATE OR REPLACE FUNCTION public.set_listing_photo_cover(p_listing_id uuid, p_photo_id uuid)
 RETURNS TABLE(ok boolean, reason text, photo_id uuid)
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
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

  SELECT * INTO target
  FROM public.listing_photos
  WHERE id = p_photo_id
    AND listing_id = p_listing_id
  FOR UPDATE;

  IF NOT FOUND THEN
    -- Stale UI / wrong listing / deleted elsewhere ΓÇö treat as gallery conflict.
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
$function$
;

COMMENT ON FUNCTION public.append_listing_photo(uuid, uuid, text, text) IS
  'Append listing photo metadata; allowed for draft/published/archived when can_manage_catalog.';
COMMENT ON FUNCTION public.prepare_listing_photo_delete(uuid, uuid) IS
  'Prepare photo delete; archived allowed; still blocks last photo when published.';
COMMENT ON FUNCTION public.finalize_listing_photo_delete(uuid, uuid) IS
  'Finalize photo delete; archived allowed; still blocks last photo when published.';
