-- Hard-delete listing for catalog managers (admin Excluir anúncio).
-- Cascade removes detail rows + listing_photos metadata; app cleans Storage after.
-- Storage DELETE no longer requires the listing row to still exist (post-delete cleanup).

DROP POLICY IF EXISTS listing_images_delete_catalog_manager ON storage.objects;
CREATE POLICY listing_images_delete_catalog_manager
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'listing-images'
    AND public.can_manage_catalog()
    AND public.listing_images_object_listing_id(name) IS NOT NULL
    AND name ~
      (
        '^'
        || public.listing_images_object_listing_id(name)::text
        || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|jpeg|png|webp)$'
      )
  );

CREATE OR REPLACE FUNCTION public.delete_listing(
  p_listing_id uuid,
  p_expected_version integer
)
RETURNS TABLE (
  ok boolean,
  reason text,
  storage_paths text[]
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  current_listing public.listings%ROWTYPE;
  paths text[];
BEGIN
  IF NOT public.can_manage_catalog() THEN
    RETURN QUERY SELECT false, 'forbidden'::text, NULL::text[];
    RETURN;
  END IF;

  IF p_listing_id IS NULL OR p_expected_version IS NULL OR p_expected_version < 1 THEN
    RETURN QUERY SELECT false, 'validation'::text, NULL::text[];
    RETURN;
  END IF;

  SELECT * INTO current_listing
  FROM public.listings
  WHERE id = p_listing_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT false, 'not_found'::text, NULL::text[];
    RETURN;
  END IF;

  IF current_listing.version <> p_expected_version THEN
    RETURN QUERY SELECT false, 'conflict'::text, NULL::text[];
    RETURN;
  END IF;

  SELECT coalesce(array_agg(p.storage_path ORDER BY p.position), ARRAY[]::text[])
  INTO paths
  FROM public.listing_photos p
  WHERE p.listing_id = p_listing_id;

  PERFORM public.record_admin_activity(
    'listing_deleted'::public.admin_activity_action,
    'listing',
    p_listing_id,
    jsonb_build_object(
      'title', current_listing.title,
      'slug', current_listing.slug,
      'listing_type', current_listing.listing_type::text,
      'publication_status', current_listing.publication_status::text,
      'photo_count', coalesce(cardinality(paths), 0)
    )
  );

  DELETE FROM public.listings WHERE id = p_listing_id;

  RETURN QUERY SELECT true, NULL::text, paths;
END;
$$;

COMMENT ON FUNCTION public.delete_listing(uuid, integer) IS
  'Hard-delete a listing (cascade details + photo metadata). Returns storage_paths for app cleanup. Requires can_manage_catalog + expected_version.';

REVOKE ALL ON FUNCTION public.delete_listing(uuid, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.delete_listing(uuid, integer) TO authenticated;
