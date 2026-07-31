-- Part 5.2 / Block 4 / Phase 4.6: publication media gate.
-- Option A: atomic SQL metadata gate (authoritative). Server may optionally
-- confirm Storage object presence before calling publish_listing; residual
-- orphan window is documented (no distributed TX / no PG lock across Storage HTTP).
-- Does NOT silently unpublish legacy published rows without photos.

-- ---------- Media state helper (reuses path contract from 4.1) ----------
CREATE OR REPLACE FUNCTION public.listing_media_state(p_listing_id uuid)
RETURNS TABLE (
  photo_count integer,
  cover_count integer,
  cover_photo_id uuid,
  has_valid_paths boolean,
  has_contiguous_positions boolean,
  is_valid_for_publication boolean
)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_photo_count integer := 0;
  v_cover_count integer := 0;
  v_cover_id uuid := NULL;
  v_valid_paths boolean := true;
  v_contiguous boolean := true;
  v_min_pos integer;
  v_max_pos integer;
  v_distinct_pos integer;
BEGIN
  IF p_listing_id IS NULL THEN
    RETURN QUERY SELECT
      0, 0, NULL::uuid, true, true, false;
    RETURN;
  END IF;

  SELECT
    count(*)::integer,
    count(*) FILTER (WHERE p.is_cover)::integer,
    (array_agg(p.id ORDER BY p.position) FILTER (WHERE p.is_cover))[1],
    COALESCE(
      bool_and(public.listing_photo_storage_path_is_valid(p.listing_id, p.storage_path)),
      true
    ),
    COALESCE(min(p.position), 0),
    COALESCE(max(p.position), -1),
    count(DISTINCT p.position)::integer
  INTO
    v_photo_count,
    v_cover_count,
    v_cover_id,
    v_valid_paths,
    v_min_pos,
    v_max_pos,
    v_distinct_pos
  FROM public.listing_photos p
  WHERE p.listing_id = p_listing_id;

  IF v_photo_count = 0 THEN
    v_valid_paths := true;
    v_contiguous := true;
  ELSE
    v_contiguous := (
      v_min_pos = 0
      AND v_max_pos = v_photo_count - 1
      AND v_distinct_pos = v_photo_count
    );
  END IF;

  RETURN QUERY SELECT
    v_photo_count,
    v_cover_count,
    v_cover_id,
    v_valid_paths,
    v_contiguous,
    (
      v_photo_count > 0
      AND v_cover_count = 1
      AND v_valid_paths
      AND v_contiguous
    );
END;
$$;

COMMENT ON FUNCTION public.listing_media_state(uuid) IS
  'Phase 4.6 media diagnostics for publication. Guarantees metadata: count, exactly one cover, path contract, contiguous positions 0..n-1. Does NOT inspect storage.objects (orphan window; reconciler 4.5).';

-- Harden boolean helper to full publish invariants (was path-only in 4.1).
CREATE OR REPLACE FUNCTION public.listing_has_valid_photo(p_listing_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT COALESCE(
    (
      SELECT s.is_valid_for_publication
      FROM public.listing_media_state(p_listing_id) s
    ),
    false
  );
$$;

COMMENT ON FUNCTION public.listing_has_valid_photo(uuid) IS
  'True when listing_media_state.is_valid_for_publication. Wired into photo_required in Phase 4.6. Does not prove Storage object existence.';

REVOKE ALL ON FUNCTION public.listing_media_state(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.listing_media_state(uuid)
  TO anon, authenticated;

-- ---------- Publish validation: photo_required / media_inconsistent ----------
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
  media record;
BEGIN
  SELECT * INTO listing FROM public.listings WHERE id = p_listing_id;
  IF NOT FOUND THEN RETURN ARRAY['listing_not_found']; END IF;
  -- Use array_append (not errors || 'code'): || with text treats the RHS as an
  -- array literal and raises 22P02 malformed array literal (Phase 4.6 A1).
  IF btrim(listing.title) = '' THEN errors := array_append(errors, 'title_required'); END IF;
  IF btrim(listing.slug) = '' THEN errors := array_append(errors, 'slug_required'); END IF;
  IF btrim(listing.description) = '' THEN errors := array_append(errors, 'description_required'); END IF;
  IF btrim(listing.city) = '' THEN errors := array_append(errors, 'city_required'); END IF;
  IF NOT listing.is_price_on_request AND listing.price_cents IS NULL THEN
    errors := array_append(errors, 'price_required_or_on_request');
  END IF;

  IF listing.listing_type = 'machine'::public.listing_type THEN
    IF listing.category_id IS NULL THEN
      errors := array_append(errors, 'category_required');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.machine_details WHERE listing_id = listing.id) THEN
      errors := array_append(errors, 'machine_details_required');
    END IF;
  ELSIF NOT EXISTS (
    SELECT 1 FROM public.rural_property_details
    WHERE listing_id = listing.id AND area_hectares > 0
  ) THEN
    errors := array_append(errors, 'rural_property_details_required');
  END IF;

  SELECT * INTO media FROM public.listing_media_state(listing.id);
  IF media.photo_count = 0 THEN
    errors := array_append(errors, 'photo_required');
  ELSIF NOT media.is_valid_for_publication THEN
    errors := array_append(errors, 'media_inconsistent');
  END IF;

  RETURN errors;
END;
$$;

COMMENT ON FUNCTION public.listing_publish_validation_errors(uuid) IS
  'Publish field + media gate (Phase 4.6). photo_required when no photos; media_inconsistent when rows exist but cover/path/positions break. Trigger + publish_listing RPC both use this.';

-- ---------- Atomic publish RPC (FOR UPDATE + version + media + status + audit) ----------
CREATE OR REPLACE FUNCTION public.publish_listing(
  p_listing_id uuid,
  p_expected_version integer
)
RETURNS TABLE (
  ok boolean,
  reason text,
  version integer,
  photo_count integer,
  cover_photo_id uuid
)
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  current_listing public.listings%ROWTYPE;
  media record;
  publish_errors text[];
  new_version integer;
  non_media_errors text[];
BEGIN
  IF NOT public.can_manage_catalog() THEN
    RETURN QUERY SELECT
      false, 'forbidden'::text, NULL::integer, NULL::integer, NULL::uuid;
    RETURN;
  END IF;

  IF p_listing_id IS NULL OR p_expected_version IS NULL OR p_expected_version < 1 THEN
    RETURN QUERY SELECT
      false, 'validation'::text, NULL::integer, NULL::integer, NULL::uuid;
    RETURN;
  END IF;

  SELECT * INTO current_listing
  FROM public.listings
  WHERE id = p_listing_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT
      false, 'not_found'::text, NULL::integer, NULL::integer, NULL::uuid;
    RETURN;
  END IF;

  IF current_listing.version <> p_expected_version THEN
    RETURN QUERY SELECT
      false, 'conflict'::text, current_listing.version, NULL::integer, NULL::uuid;
    RETURN;
  END IF;

  IF current_listing.publication_status = 'archived'::public.publication_status THEN
    RETURN QUERY SELECT
      false, 'archived'::text, current_listing.version, NULL::integer, NULL::uuid;
    RETURN;
  END IF;

  SELECT * INTO media FROM public.listing_media_state(p_listing_id);

  -- Idempotent re-publish: already published keeps status; still refuse invalid media.
  IF current_listing.publication_status = 'published'::public.publication_status THEN
    IF NOT media.is_valid_for_publication THEN
      IF media.photo_count = 0 THEN
        RETURN QUERY SELECT
          false, 'photo_required'::text, current_listing.version, 0, NULL::uuid;
      ELSE
        RETURN QUERY SELECT
          false, 'media_inconsistent'::text, current_listing.version,
          media.photo_count, media.cover_photo_id;
      END IF;
      RETURN;
    END IF;
    RETURN QUERY SELECT
      true, NULL::text, current_listing.version, media.photo_count, media.cover_photo_id;
    RETURN;
  END IF;

  -- draft → published
  IF media.photo_count = 0 THEN
    RETURN QUERY SELECT
      false, 'photo_required'::text, current_listing.version, 0, NULL::uuid;
    RETURN;
  END IF;

  IF NOT media.is_valid_for_publication THEN
    RETURN QUERY SELECT
      false, 'media_inconsistent'::text, current_listing.version,
      media.photo_count, media.cover_photo_id;
    RETURN;
  END IF;

  publish_errors := public.listing_publish_validation_errors(p_listing_id);
  non_media_errors := ARRAY(
    SELECT e
    FROM unnest(publish_errors) AS e
    WHERE e NOT IN ('photo_required', 'media_inconsistent')
  );
  IF cardinality(non_media_errors) > 0 THEN
    RETURN QUERY SELECT
      false, 'validation'::text, current_listing.version,
      media.photo_count, media.cover_photo_id;
    RETURN;
  END IF;

  UPDATE public.listings
  SET publication_status = 'published'::public.publication_status
  WHERE id = p_listing_id
  RETURNING listings.version INTO new_version;

  BEGIN
    PERFORM public.record_admin_activity(
      'listing_published'::public.admin_activity_action,
      'listing',
      p_listing_id,
      jsonb_build_object(
        'photo_count', media.photo_count,
        'cover_photo_id', media.cover_photo_id,
        'from_version', p_expected_version,
        'to_version', new_version
      )
    );
  EXCEPTION
    WHEN OTHERS THEN
      NULL; -- best-effort audit (same pattern as app layer)
  END;

  RETURN QUERY SELECT
    true, NULL::text, new_version, media.photo_count, media.cover_photo_id;
END;
$$;

COMMENT ON FUNCTION public.publish_listing(uuid, integer) IS
  'Phase 4.6 atomic publish: can_manage_catalog, FOR UPDATE, expected_version, media gate, status→published, audit. Trigger remains defense-in-depth for direct UPDATEs.';

REVOKE ALL ON FUNCTION public.publish_listing(uuid, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.publish_listing(uuid, integer) TO authenticated;
