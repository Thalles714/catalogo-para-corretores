-- Part 5.2 / Block 4 / Phase 4.3: atomic listing photo append + audit label.
-- Justified: 4.1 deferred gallery RPCs; unprotected SELECT max(position)+INSERT
-- races on UNIQUE(listing_id, position) and the one-cover index. This RPC locks
-- the listing row, assigns position/cover, and inserts metadata in one transaction.
-- Does NOT add MIME/size/dimension columns, orphan jobs, DELETE metadata, UI, or
-- photo_required publish gate (still 4.4–4.6).

ALTER TYPE public.admin_activity_action
  ADD VALUE IF NOT EXISTS 'listing_photo_uploaded';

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

  -- Object basename must be the server-generated photo id (not a free-form name).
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

COMMENT ON FUNCTION public.append_listing_photo(uuid, uuid, text, text) IS
  'Phase 4.3: atomically append listing_photos under listing FOR UPDATE; first photo is cover. Caller must already have written the Storage object and compensate on failure.';

REVOKE ALL ON FUNCTION public.append_listing_photo(uuid, uuid, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.append_listing_photo(uuid, uuid, text, text)
  TO authenticated;
