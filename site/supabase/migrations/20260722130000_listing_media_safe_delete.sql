-- Part 5.2 / Block 4 / Phase 4.5: safe photo delete + hardened Storage DELETE.
-- Strategy C: prepare (short DB lock) → Storage remove (no PG lock held) → finalize.
-- Does NOT activate photo_required publish gate (4.6). No production cron.

ALTER TYPE public.admin_activity_action
  ADD VALUE IF NOT EXISTS 'listing_photo_deleted';

ALTER TYPE public.admin_activity_action
  ADD VALUE IF NOT EXISTS 'listing_photo_delete_partial';

ALTER TYPE public.admin_activity_action
  ADD VALUE IF NOT EXISTS 'listing_photos_reconciled';

-- ---------- listing_photos DELETE for catalog managers (metadata finalize) ----------
DROP POLICY IF EXISTS listing_photos_delete_catalog_manager ON public.listing_photos;
CREATE POLICY listing_photos_delete_catalog_manager
  ON public.listing_photos FOR DELETE
  TO authenticated
  USING (public.can_manage_catalog());

-- Table privilege required in addition to RLS (matches INSERT/UPDATE grants).
GRANT DELETE ON TABLE public.listing_photos TO authenticated;

-- ---------- Harden Storage DELETE to full path contract (M2 from 4.1) ----------
-- Keeps 4.3 compensation working: compensation paths always match the contract.
DROP POLICY IF EXISTS listing_images_delete_catalog_manager ON storage.objects;
CREATE POLICY listing_images_delete_catalog_manager
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'listing-images'
    AND public.can_manage_catalog()
    AND public.listing_images_object_listing_id(name) IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.listings l
      WHERE l.id = public.listing_images_object_listing_id(name)
    )
    AND name ~
      (
        '^'
        || public.listing_images_object_listing_id(name)::text
        || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|jpeg|png|webp)$'
      )
  );

-- Note: COMMENT ON POLICY for storage.objects requires table owner; omitted intentionally.

-- ---------- prepare: validate under short FOR UPDATE; return server path; release ----------
CREATE OR REPLACE FUNCTION public.prepare_listing_photo_delete(
  p_listing_id uuid,
  p_photo_id uuid
)
RETURNS TABLE (
  ok boolean,
  reason text,
  storage_path text,
  was_cover boolean,
  remaining_count integer,
  already_deleted boolean
)
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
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

  IF current_listing.publication_status = 'archived'::public.publication_status THEN
    RETURN QUERY SELECT
      false, 'archived'::text, NULL::text, NULL::boolean, NULL::integer, false;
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
$$;

COMMENT ON FUNCTION public.prepare_listing_photo_delete(uuid, uuid) IS
  'Phase 4.5: short-lock validate delete; returns storage_path to server only. Does not mutate. Lock released on commit — do not hold across Storage HTTP.';

REVOKE ALL ON FUNCTION public.prepare_listing_photo_delete(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.prepare_listing_photo_delete(uuid, uuid) TO authenticated;

-- ---------- finalize: delete metadata, compact 0..n-1, ensure single cover ----------
CREATE OR REPLACE FUNCTION public.finalize_listing_photo_delete(
  p_listing_id uuid,
  p_photo_id uuid
)
RETURNS TABLE (
  ok boolean,
  reason text,
  remaining_count integer,
  cover_photo_id uuid,
  already_deleted boolean
)
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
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

  IF current_listing.publication_status = 'archived'::public.publication_status THEN
    RETURN QUERY SELECT
      false, 'archived'::text, NULL::integer, NULL::uuid, false;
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
$$;

COMMENT ON FUNCTION public.finalize_listing_photo_delete(uuid, uuid) IS
  'Phase 4.5: delete listing_photos row, compact positions 0..n-1, ensure exactly one cover when n>0. Call after Storage remove; do not hold prepare lock across Storage.';

REVOKE ALL ON FUNCTION public.finalize_listing_photo_delete(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.finalize_listing_photo_delete(uuid, uuid) TO authenticated;
