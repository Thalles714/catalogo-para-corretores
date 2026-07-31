-- Part 5.2 / Block 4 / Phase 4.1: listing media invariants + minimal Storage writes.
-- Does NOT activate photo_required on publish (Phase 4.6). Does NOT add upload RPCs,
-- MIME validation, gallery UI, or listing_photos DELETE (Phases 4.2–4.5).

-- ---------- Path helpers ----------
-- Contract retained from Block 0B/2 (not listings/{id}/...):
--   {listing_id}/{object_uuid}.{jpg|jpeg|png|webp}
CREATE OR REPLACE FUNCTION public.listing_photo_storage_path_is_valid(
  p_listing_id uuid,
  p_storage_path text
)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
SET search_path = public
AS $$
  SELECT
    p_listing_id IS NOT NULL
    AND p_storage_path IS NOT NULL
    AND p_storage_path ~
      (
        '^'
        || p_listing_id::text
        || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|jpeg|png|webp)$'
      );
$$;

COMMENT ON FUNCTION public.listing_photo_storage_path_is_valid(uuid, text) IS
  'True when storage_path matches {listing_id}/{uuid}.{jpg|jpeg|png|webp}. Content/MIME checks are Phase 4.2.';

-- Safe folder → listing id for Storage RLS. Avoids cast errors on malformed names.
CREATE OR REPLACE FUNCTION public.listing_images_object_listing_id(p_object_name text)
RETURNS uuid
LANGUAGE sql
STABLE
PARALLEL SAFE
SET search_path = public
AS $$
  SELECT CASE
    WHEN (storage.foldername(p_object_name))[1]
      ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    THEN ((storage.foldername(p_object_name))[1])::uuid
    ELSE NULL
  END;
$$;

COMMENT ON FUNCTION public.listing_images_object_listing_id(text) IS
  'Returns the listing UUID from the first Storage folder segment, or NULL if malformed.';

-- Valid photo for future publish gate (4.6): definitive metadata row with a
-- contract-compliant path. Does not inspect storage.objects (orphan reconciliation
-- is Phase 4.5). Incomplete/empty paths do not count.
CREATE OR REPLACE FUNCTION public.listing_has_valid_photo(p_listing_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.listing_photos p
    WHERE p.listing_id = p_listing_id
      AND public.listing_photo_storage_path_is_valid(p.listing_id, p.storage_path)
  );
$$;

COMMENT ON FUNCTION public.listing_has_valid_photo(uuid) IS
  'Foundation for photo_required. Not wired into listing_publish_validation_errors until Phase 4.6 so publish keeps working before admin upload exists.';

REVOKE ALL ON FUNCTION public.listing_photo_storage_path_is_valid(uuid, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.listing_images_object_listing_id(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.listing_has_valid_photo(uuid) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.listing_photo_storage_path_is_valid(uuid, text)
  TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.listing_images_object_listing_id(text)
  TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.listing_has_valid_photo(uuid)
  TO anon, authenticated;

-- ---------- Preflight: refuse incompatible metadata before constraints ----------
DO $$
DECLARE
  bad_count integer;
BEGIN
  SELECT count(*)::integer INTO bad_count
  FROM public.listing_photos p
  WHERE NOT public.listing_photo_storage_path_is_valid(p.listing_id, p.storage_path);

  IF bad_count > 0 THEN
    RAISE EXCEPTION
      'listing_media_invariants: % listing_photos row(s) violate path contract {listing_id}/{uuid}.{ext}; refusing constraint (no auto-delete)',
      bad_count;
  END IF;
END;
$$;

-- Reinforce existing invariants with explicit comments; recreate cover index if missing.
COMMENT ON CONSTRAINT listing_photos_position_unique ON public.listing_photos IS
  'Deterministic gallery order: one position per listing.';
COMMENT ON CONSTRAINT listing_photos_position_non_negative ON public.listing_photos IS
  'Gallery positions are required and non-negative.';
COMMENT ON CONSTRAINT listing_photos_storage_path_unique ON public.listing_photos IS
  'Each Storage object path maps to at most one photo row (no shared paths across listings).';
COMMENT ON COLUMN public.listing_photos.listing_id IS
  'Owning listing. ON DELETE CASCADE removes metadata when a listing is hard-deleted; operational delete remains archive. Storage objects are not cascade-deleted.';
COMMENT ON COLUMN public.listing_photos.storage_path IS
  'Private bucket object key only — never a public URL. Contract: {listing_id}/{uuid}.{jpg|jpeg|png|webp}.';
COMMENT ON COLUMN public.listing_photos.is_cover IS
  'At most one true cover per listing (partial unique index).';

CREATE UNIQUE INDEX IF NOT EXISTS listing_photos_one_cover_per_listing
  ON public.listing_photos (listing_id)
  WHERE is_cover = true;

CREATE INDEX IF NOT EXISTS idx_listing_photos_listing_position
  ON public.listing_photos (listing_id, position);

ALTER TABLE public.listing_photos
  DROP CONSTRAINT IF EXISTS listing_photos_storage_path_matches_listing;

ALTER TABLE public.listing_photos
  ADD CONSTRAINT listing_photos_storage_path_matches_listing
  CHECK (
    public.listing_photo_storage_path_is_valid(listing_id, storage_path)
  );

COMMENT ON CONSTRAINT listing_photos_storage_path_matches_listing ON public.listing_photos IS
  'Path must live under the owning listing folder; blocks free-form client paths and cross-listing namespaces.';

-- ---------- listing_photos RLS: path must match listing; still no DELETE ----------
DROP POLICY IF EXISTS listing_photos_insert_catalog_manager ON public.listing_photos;
CREATE POLICY listing_photos_insert_catalog_manager
  ON public.listing_photos FOR INSERT
  TO authenticated
  WITH CHECK (
    public.can_manage_catalog()
    AND public.listing_photo_storage_path_is_valid(listing_id, storage_path)
  );

DROP POLICY IF EXISTS listing_photos_update_catalog_manager ON public.listing_photos;
CREATE POLICY listing_photos_update_catalog_manager
  ON public.listing_photos FOR UPDATE
  TO authenticated
  USING (public.can_manage_catalog())
  WITH CHECK (
    public.can_manage_catalog()
    AND public.listing_photo_storage_path_is_valid(listing_id, storage_path)
  );

-- ---------- Storage: private bucket; catalog managers may INSERT/DELETE in listing folders ----------
-- Objects remain immutable: no UPDATE policy. SELECT allows catalog managers so
-- editors can sign draft previews; anonymous still only sees published folders.

DROP POLICY IF EXISTS listing_images_select_published_or_admin ON storage.objects;
CREATE POLICY listing_images_select_published_or_catalog_manager
  ON storage.objects FOR SELECT
  TO anon, authenticated
  USING (
    bucket_id = 'listing-images'
    AND (
      public.can_manage_catalog()
      OR (
        public.listing_images_object_listing_id(name) IS NOT NULL
        AND public.is_published_listing(public.listing_images_object_listing_id(name))
      )
    )
  );

DROP POLICY IF EXISTS listing_images_insert_admin ON storage.objects;
DROP POLICY IF EXISTS listing_images_insert_catalog_manager ON storage.objects;
CREATE POLICY listing_images_insert_catalog_manager
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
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

DROP POLICY IF EXISTS listing_images_update_admin ON storage.objects;
DROP POLICY IF EXISTS listing_images_update_catalog_manager ON storage.objects;
-- Intentionally no UPDATE: replace = insert new object + delete old (Phase 4.3/4.5).

DROP POLICY IF EXISTS listing_images_delete_admin ON storage.objects;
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
  );

COMMENT ON FUNCTION public.listing_publish_validation_errors(uuid) IS
  'Publish validation without photo_required. Phase 4.1 adds listing_has_valid_photo() as the reusable foundation; wiring photo_required is deferred to Phase 4.6 so current publish is not blocked before admin upload exists.';
