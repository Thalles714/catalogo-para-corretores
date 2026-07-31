-- Part 5.2 / Block 4 / Phase 4.6: publication media gate SQL tests.
-- Run via: npm run test:db-listing-publication-media-gate
-- Repeatable without reset between consecutive runs.

\set ON_ERROR_STOP on

CREATE OR REPLACE FUNCTION pg_temp.assert_true(condition boolean, message text)
RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  IF NOT condition THEN RAISE EXCEPTION 'assertion failed: %', message; END IF;
END;
$$;

-- Cleanup prior runs
DELETE FROM public.admin_activity_log
WHERE entity_id IN (
  'b4600000-0000-4000-8000-0000000000d1',
  'b4600000-0000-4000-8000-0000000000d2',
  'b4600000-0000-4000-8000-0000000000d3',
  'b4600000-0000-4000-8000-0000000000e1',
  'b4600000-0000-4000-8000-0000000000a1',
  'b4600000-0000-4000-8000-000000000081'
);
DELETE FROM public.listing_photos
WHERE listing_id IN (
  'b4600000-0000-4000-8000-0000000000d1',
  'b4600000-0000-4000-8000-0000000000d2',
  'b4600000-0000-4000-8000-0000000000d3',
  'b4600000-0000-4000-8000-0000000000e1',
  'b4600000-0000-4000-8000-0000000000a1',
  'b4600000-0000-4000-8000-000000000081'
);
DELETE FROM public.machine_details
WHERE listing_id IN (
  'b4600000-0000-4000-8000-0000000000d1',
  'b4600000-0000-4000-8000-0000000000d2',
  'b4600000-0000-4000-8000-0000000000d3',
  'b4600000-0000-4000-8000-0000000000a1',
  'b4600000-0000-4000-8000-000000000081'
);
DELETE FROM public.rural_property_details
WHERE listing_id = 'b4600000-0000-4000-8000-0000000000e1';
DELETE FROM public.listings
WHERE id IN (
  'b4600000-0000-4000-8000-0000000000d1',
  'b4600000-0000-4000-8000-0000000000d2',
  'b4600000-0000-4000-8000-0000000000d3',
  'b4600000-0000-4000-8000-0000000000e1',
  'b4600000-0000-4000-8000-0000000000a1',
  'b4600000-0000-4000-8000-000000000081'
);
DELETE FROM public.profiles
WHERE id IN (
  'b1600000-0000-4000-8000-000000000001',
  'b1600000-0000-4000-8000-000000000002',
  'b1600000-0000-4000-8000-000000000003'
);

SET session_replication_role = replica;
INSERT INTO public.profiles (id, role) VALUES
  ('b1600000-0000-4000-8000-000000000001', 'admin'),
  ('b1600000-0000-4000-8000-000000000002', 'editor'),
  ('b1600000-0000-4000-8000-000000000003', 'user')
ON CONFLICT (id) DO UPDATE SET role = EXCLUDED.role;
SET session_replication_role = DEFAULT;

INSERT INTO public.listings (
  id, listing_type, title, slug, description, city, state,
  publication_status, version, category_id, is_price_on_request
) VALUES
  (
    'b4600000-0000-4000-8000-0000000000d1', 'machine', 'Phase46 Draft Ready',
    'phase46-draft-ready', 'desc', 'Teresina', 'PI', 'draft', 1,
    '11111111-1111-1111-1111-111111111101', true
  ),
  (
    'b4600000-0000-4000-8000-0000000000d2', 'machine', 'Phase46 Draft Empty',
    'phase46-draft-empty', 'desc', 'Teresina', 'PI', 'draft', 1,
    '11111111-1111-1111-1111-111111111101', true
  ),
  (
    'b4600000-0000-4000-8000-0000000000d3', 'machine', 'Phase46 Draft Inconsistent',
    'phase46-draft-inconsistent', 'desc', 'Teresina', 'PI', 'draft', 1,
    '11111111-1111-1111-1111-111111111101', true
  ),
  (
    'b4600000-0000-4000-8000-0000000000a1', 'machine', 'Phase46 Archived',
    'phase46-archived', 'desc', 'Teresina', 'PI', 'archived', 1,
    '11111111-1111-1111-1111-111111111101', true
  ),
  (
    'b4600000-0000-4000-8000-000000000081', 'machine', 'Phase46 Published',
    'phase46-published', 'desc', 'Teresina', 'PI', 'published', 1,
    '11111111-1111-1111-1111-111111111101', true
  ),
  (
    'b4600000-0000-4000-8000-0000000000e1', 'rural_property', 'Phase46 Rural Ready',
    'phase46-rural-ready', 'desc', 'Oeiras', 'PI', 'draft', 1,
    NULL, true
  )
ON CONFLICT (id) DO UPDATE
SET publication_status = EXCLUDED.publication_status,
    title = EXCLUDED.title,
    version = EXCLUDED.version,
    category_id = EXCLUDED.category_id,
    is_price_on_request = EXCLUDED.is_price_on_request;

INSERT INTO public.machine_details (
  listing_id, brand_id, model, year, traction, condition
) VALUES
  ('b4600000-0000-4000-8000-0000000000d1', '22222222-2222-2222-2222-222222222201', 'M46', 2020, '4x4', 'used'),
  ('b4600000-0000-4000-8000-0000000000d2', '22222222-2222-2222-2222-222222222201', 'M46e', 2020, '4x4', 'used'),
  ('b4600000-0000-4000-8000-0000000000d3', '22222222-2222-2222-2222-222222222201', 'M46i', 2020, '4x4', 'used'),
  ('b4600000-0000-4000-8000-0000000000a1', '22222222-2222-2222-2222-222222222201', 'M46a', 2020, '4x4', 'used'),
  ('b4600000-0000-4000-8000-000000000081', '22222222-2222-2222-2222-222222222201', 'M46p', 2020, '4x4', 'used')
ON CONFLICT (listing_id) DO NOTHING;

INSERT INTO public.rural_property_details (
  listing_id, property_type, area_hectares, has_water, has_energy, improvements
) VALUES (
  'b4600000-0000-4000-8000-0000000000e1', 'farm', 10, true, true, 'ok'
)
ON CONFLICT (listing_id) DO NOTHING;

-- Valid single photo (draft ready + published + rural + archived)
INSERT INTO public.listing_photos (id, listing_id, storage_path, position, is_cover)
VALUES
  (
    'c4600000-0000-4000-8000-0000000000d1',
    'b4600000-0000-4000-8000-0000000000d1',
    'b4600000-0000-4000-8000-0000000000d1/c4600000-0000-4000-8000-0000000000d1.jpg',
    0, true
  ),
  (
    'c4600000-0000-4000-8000-000000000081',
    'b4600000-0000-4000-8000-000000000081',
    'b4600000-0000-4000-8000-000000000081/c4600000-0000-4000-8000-000000000081.jpg',
    0, true
  ),
  (
    'c4600000-0000-4000-8000-0000000000e1',
    'b4600000-0000-4000-8000-0000000000e1',
    'b4600000-0000-4000-8000-0000000000e1/c4600000-0000-4000-8000-0000000000e1.jpg',
    0, true
  ),
  (
    'c4600000-0000-4000-8000-0000000000f1',
    'b4600000-0000-4000-8000-0000000000a1',
    'b4600000-0000-4000-8000-0000000000a1/c4600000-0000-4000-8000-0000000000f1.jpg',
    0, true
  )
ON CONFLICT (id) DO NOTHING;

-- Inconsistent: gap in positions (0 then 2) — insert via replica to skip CHECK? Path is fine; positions unique.
-- Can't easily create two covers due to partial unique index. Use gap:
DELETE FROM public.listing_photos WHERE listing_id = 'b4600000-0000-4000-8000-0000000000d3';
INSERT INTO public.listing_photos (id, listing_id, storage_path, position, is_cover)
VALUES
  (
    'c4600000-0000-4000-8000-0000000000c1',
    'b4600000-0000-4000-8000-0000000000d3',
    'b4600000-0000-4000-8000-0000000000d3/c4600000-0000-4000-8000-0000000000c1.jpg',
    0, true
  ),
  (
    'c4600000-0000-4000-8000-0000000000c2',
    'b4600000-0000-4000-8000-0000000000d3',
    'b4600000-0000-4000-8000-0000000000d3/c4600000-0000-4000-8000-0000000000c2.jpg',
    2, false
  );

DO $$
DECLARE
  media record;
  errors text[];
  r record;
  prep record;
  v integer;
BEGIN
  -- listing_media_state: empty draft
  SELECT * INTO media FROM public.listing_media_state('b4600000-0000-4000-8000-0000000000d2');
  PERFORM pg_temp.assert_true(media.photo_count = 0 AND NOT media.is_valid_for_publication, 'empty not valid');

  -- valid single photo
  SELECT * INTO media FROM public.listing_media_state('b4600000-0000-4000-8000-0000000000d1');
  PERFORM pg_temp.assert_true(media.is_valid_for_publication AND media.cover_count = 1, 'valid single');

  -- gap positions → inconsistent
  SELECT * INTO media FROM public.listing_media_state('b4600000-0000-4000-8000-0000000000d3');
  PERFORM pg_temp.assert_true(
    media.photo_count = 2 AND NOT media.has_contiguous_positions AND NOT media.is_valid_for_publication,
    'gap is inconsistent'
  );

  -- listing_has_valid_photo mirrors state
  PERFORM pg_temp.assert_true(
    public.listing_has_valid_photo('b4600000-0000-4000-8000-0000000000d1'),
    'has_valid true'
  );
  PERFORM pg_temp.assert_true(
    NOT public.listing_has_valid_photo('b4600000-0000-4000-8000-0000000000d2'),
    'has_valid false empty'
  );

  -- validation errors include photo_required / media_inconsistent
  errors := public.listing_publish_validation_errors('b4600000-0000-4000-8000-0000000000d2');
  PERFORM pg_temp.assert_true('photo_required' = ANY (errors), 'photo_required error');
  errors := public.listing_publish_validation_errors('b4600000-0000-4000-8000-0000000000d3');
  PERFORM pg_temp.assert_true('media_inconsistent' = ANY (errors), 'media_inconsistent error');
  errors := public.listing_publish_validation_errors('b4600000-0000-4000-8000-0000000000d1');
  PERFORM pg_temp.assert_true(NOT ('photo_required' = ANY (errors)), 'ready has no photo_required');

  -- Soft field validation (A1): array_append must not raise 22P02; codes preserved
  UPDATE public.listings
  SET title = ''
  WHERE id = 'b4600000-0000-4000-8000-0000000000d1';
  errors := public.listing_publish_validation_errors('b4600000-0000-4000-8000-0000000000d1');
  PERFORM pg_temp.assert_true('title_required' = ANY (errors), 'soft title_required');
  PERFORM pg_temp.assert_true(NOT ('photo_required' = ANY (errors)), 'title case keeps valid media');

  UPDATE public.listings
  SET title = 'Phase46 Draft Ready', city = ''
  WHERE id = 'b4600000-0000-4000-8000-0000000000d1';
  errors := public.listing_publish_validation_errors('b4600000-0000-4000-8000-0000000000d1');
  PERFORM pg_temp.assert_true('city_required' = ANY (errors), 'soft city_required');

  UPDATE public.listings
  SET city = 'Teresina', is_price_on_request = false, price_cents = NULL
  WHERE id = 'b4600000-0000-4000-8000-0000000000d1';
  errors := public.listing_publish_validation_errors('b4600000-0000-4000-8000-0000000000d1');
  PERFORM pg_temp.assert_true(
    'price_required_or_on_request' = ANY (errors),
    'soft price_required_or_on_request'
  );

  -- Restore ready draft fields before publish success path below
  UPDATE public.listings
  SET title = 'Phase46 Draft Ready',
      city = 'Teresina',
      is_price_on_request = true,
      price_cents = NULL
  WHERE id = 'b4600000-0000-4000-8000-0000000000d1';

  -- anon / no subject → forbidden
  PERFORM set_config('request.jwt.claim.sub', '', true);
  SELECT * INTO r FROM public.publish_listing(
    'b4600000-0000-4000-8000-0000000000d1', 1
  );
  PERFORM pg_temp.assert_true(NOT r.ok AND r.reason = 'forbidden', 'anon forbidden');

  -- common user forbidden
  PERFORM set_config('request.jwt.claim.sub', 'b1600000-0000-4000-8000-000000000003', true);
  SELECT * INTO r FROM public.publish_listing(
    'b4600000-0000-4000-8000-0000000000d1', 1
  );
  PERFORM pg_temp.assert_true(NOT r.ok AND r.reason = 'forbidden', 'user forbidden');

  -- editor: empty → photo_required
  PERFORM set_config('request.jwt.claim.sub', 'b1600000-0000-4000-8000-000000000002', true);
  SELECT * INTO r FROM public.publish_listing(
    'b4600000-0000-4000-8000-0000000000d2', 1
  );
  PERFORM pg_temp.assert_true(NOT r.ok AND r.reason = 'photo_required', 'editor empty blocked');

  -- editor: inconsistent
  SELECT * INTO r FROM public.publish_listing(
    'b4600000-0000-4000-8000-0000000000d3', 1
  );
  PERFORM pg_temp.assert_true(NOT r.ok AND r.reason = 'media_inconsistent', 'editor inconsistent blocked');

  -- editor: archived
  SELECT * INTO r FROM public.publish_listing(
    'b4600000-0000-4000-8000-0000000000a1', 1
  );
  PERFORM pg_temp.assert_true(NOT r.ok AND r.reason = 'archived', 'archived blocked');

  -- editor: version conflict
  SELECT * INTO r FROM public.publish_listing(
    'b4600000-0000-4000-8000-0000000000d1', 99
  );
  PERFORM pg_temp.assert_true(NOT r.ok AND r.reason = 'conflict', 'version conflict');

  -- Soft validation via RPC (valid media + missing fields → reason=validation, stays draft)
  UPDATE public.listings
  SET title = ''
  WHERE id = 'b4600000-0000-4000-8000-0000000000d1';
  SELECT version INTO v FROM public.listings WHERE id = 'b4600000-0000-4000-8000-0000000000d1';
  SELECT * INTO r FROM public.publish_listing(
    'b4600000-0000-4000-8000-0000000000d1', v
  );
  PERFORM pg_temp.assert_true(NOT r.ok AND r.reason = 'validation', 'rpc soft title validation');
  PERFORM pg_temp.assert_true(
    (SELECT publication_status::text FROM public.listings WHERE id = 'b4600000-0000-4000-8000-0000000000d1')
      = 'draft',
    'rpc soft title left draft'
  );

  UPDATE public.listings
  SET title = 'Phase46 Draft Ready',
      is_price_on_request = false,
      price_cents = NULL
  WHERE id = 'b4600000-0000-4000-8000-0000000000d1';
  SELECT version INTO v FROM public.listings WHERE id = 'b4600000-0000-4000-8000-0000000000d1';
  SELECT * INTO r FROM public.publish_listing(
    'b4600000-0000-4000-8000-0000000000d1', v
  );
  PERFORM pg_temp.assert_true(NOT r.ok AND r.reason = 'validation', 'rpc soft price validation');

  UPDATE public.listings
  SET title = 'Phase46 Draft Ready',
      city = 'Teresina',
      is_price_on_request = true,
      price_cents = NULL
  WHERE id = 'b4600000-0000-4000-8000-0000000000d1';
  SELECT version INTO v FROM public.listings WHERE id = 'b4600000-0000-4000-8000-0000000000d1';

  -- editor: success machine
  SELECT * INTO r FROM public.publish_listing(
    'b4600000-0000-4000-8000-0000000000d1', v
  );
  PERFORM pg_temp.assert_true(r.ok AND r.photo_count = 1, 'editor publish machine');
  PERFORM pg_temp.assert_true(
    (SELECT publication_status::text FROM public.listings WHERE id = 'b4600000-0000-4000-8000-0000000000d1')
      = 'published',
    'status published'
  );

  -- last published photo still blocked (4.5)
  SELECT * INTO prep FROM public.prepare_listing_photo_delete(
    'b4600000-0000-4000-8000-0000000000d1',
    'c4600000-0000-4000-8000-0000000000d1'
  );
  PERFORM pg_temp.assert_true(
    NOT prep.ok AND prep.reason = 'last_published_photo',
    'last published photo still blocked'
  );
END;
$$;

-- Separate DO for rural success (cleaner version fetch)
DO $$
DECLARE
  v integer;
  r record;
BEGIN
  PERFORM set_config('request.jwt.claim.sub', 'b1600000-0000-4000-8000-000000000001', true);
  SELECT version INTO v FROM public.listings WHERE id = 'b4600000-0000-4000-8000-0000000000e1';
  SELECT * INTO r FROM public.publish_listing('b4600000-0000-4000-8000-0000000000e1', v);
  PERFORM pg_temp.assert_true(r.ok, 'admin publish rural');
END;
$$;

-- Bypass: direct UPDATE to published without photo must fail via trigger
DO $$
BEGIN
  PERFORM set_config('request.jwt.claim.sub', 'b1600000-0000-4000-8000-000000000002', true);
  BEGIN
    UPDATE public.listings
    SET publication_status = 'published'
    WHERE id = 'b4600000-0000-4000-8000-0000000000d2';
    RAISE EXCEPTION 'bypass update should have failed';
  EXCEPTION
    WHEN check_violation THEN
      NULL; -- expected from enforce_listing_publish_validation
    WHEN OTHERS THEN
      IF SQLERRM LIKE '%photo_required%' OR SQLERRM LIKE '%cannot be published%' THEN
        NULL;
      ELSE
        RAISE;
      END IF;
  END;
  PERFORM pg_temp.assert_true(
    (SELECT publication_status::text FROM public.listings WHERE id = 'b4600000-0000-4000-8000-0000000000d2')
      = 'draft',
    'bypass left draft'
  );
END;
$$;

SELECT set_config('request.jwt.claim.sub', '', true);

-- Legacy inventory (report only — seed DEMO without photos must remain)
DO $$
DECLARE
  legacy_count integer;
BEGIN
  SELECT count(*)::integer INTO legacy_count
  FROM public.listings l
  WHERE l.publication_status = 'published'
    AND NOT public.listing_has_valid_photo(l.id);
  RAISE NOTICE 'legacy_published_without_valid_photo=%', legacy_count;
  -- Seed DEMO implemento may be 1; do not auto-unpublish.
END;
$$;

-- Explicit legacy seed tests: demo-implemento-ficticio-grade
DO $$
DECLARE
  demo_id uuid;
  demo_version integer;
  demo_title text;
  demo_city text;
  errors text[];
  blocked boolean := false;
BEGIN
  SELECT id, version, title, city
  INTO demo_id, demo_version, demo_title, demo_city
  FROM public.listings
  WHERE slug = 'demo-implemento-ficticio-grade';

  PERFORM pg_temp.assert_true(demo_id IS NOT NULL, 'demo seed listing exists');
  PERFORM pg_temp.assert_true(
    (SELECT publication_status::text FROM public.listings WHERE id = demo_id) = 'published',
    'demo starts published'
  );
  PERFORM pg_temp.assert_true(
    NOT public.listing_has_valid_photo(demo_id),
    'demo published without valid photo'
  );

  errors := public.listing_publish_validation_errors(demo_id);
  PERFORM pg_temp.assert_true('photo_required' = ANY (errors), 'demo validation photo_required');

  -- Title / city edits on published-without-photo must be blocked by trigger
  PERFORM set_config('request.jwt.claim.sub', 'b1600000-0000-4000-8000-000000000002', true);
  BEGIN
    UPDATE public.listings
    SET title = demo_title || ' edit'
    WHERE id = demo_id;
    RAISE EXCEPTION 'demo title edit should have failed';
  EXCEPTION
    WHEN check_violation THEN
      blocked := true;
    WHEN OTHERS THEN
      IF SQLERRM LIKE '%photo_required%' OR SQLERRM LIKE '%cannot be published%' THEN
        blocked := true;
      ELSE
        RAISE;
      END IF;
  END;
  PERFORM pg_temp.assert_true(blocked, 'demo title edit blocked');
  PERFORM pg_temp.assert_true(
    (SELECT title FROM public.listings WHERE id = demo_id) = demo_title,
    'demo title unchanged'
  );

  blocked := false;
  BEGIN
    UPDATE public.listings
    SET city = CASE WHEN city = 'Teresina' THEN 'Oeiras' ELSE 'Teresina' END
    WHERE id = demo_id;
    RAISE EXCEPTION 'demo city edit should have failed';
  EXCEPTION
    WHEN check_violation THEN
      blocked := true;
    WHEN OTHERS THEN
      IF SQLERRM LIKE '%photo_required%' OR SQLERRM LIKE '%cannot be published%' THEN
        blocked := true;
      ELSE
        RAISE;
      END IF;
  END;
  PERFORM pg_temp.assert_true(blocked, 'demo city edit blocked');
  PERFORM pg_temp.assert_true(
    (SELECT city FROM public.listings WHERE id = demo_id) = demo_city,
    'demo city unchanged'
  );

  -- Unpublish allowed without photo
  UPDATE public.listings
  SET publication_status = 'draft'
  WHERE id = demo_id;
  PERFORM pg_temp.assert_true(
    (SELECT publication_status::text FROM public.listings WHERE id = demo_id) = 'draft',
    'demo unpublish to draft'
  );

  -- Archive + restore allowed without photo
  UPDATE public.listings
  SET publication_status = 'archived'
  WHERE id = demo_id;
  PERFORM pg_temp.assert_true(
    (SELECT publication_status::text FROM public.listings WHERE id = demo_id) = 'archived',
    'demo archive'
  );
  UPDATE public.listings
  SET publication_status = 'draft'
  WHERE id = demo_id;
  PERFORM pg_temp.assert_true(
    (SELECT publication_status::text FROM public.listings WHERE id = demo_id) = 'draft',
    'demo restore to draft'
  );

  -- Re-publish without photo still blocked; restore seed published state via replica
  blocked := false;
  BEGIN
    UPDATE public.listings
    SET publication_status = 'published'
    WHERE id = demo_id;
    RAISE EXCEPTION 'demo republish without photo should fail';
  EXCEPTION
    WHEN check_violation THEN
      blocked := true;
    WHEN OTHERS THEN
      IF SQLERRM LIKE '%photo_required%' OR SQLERRM LIKE '%cannot be published%' THEN
        blocked := true;
      ELSE
        RAISE;
      END IF;
  END;
  PERFORM pg_temp.assert_true(blocked, 'demo republish without photo blocked');

  SET session_replication_role = replica;
  UPDATE public.listings
  SET publication_status = 'published'::public.publication_status,
      title = demo_title,
      city = demo_city,
      version = demo_version
  WHERE id = demo_id;
  SET session_replication_role = DEFAULT;

  PERFORM pg_temp.assert_true(
    (SELECT publication_status::text FROM public.listings WHERE id = demo_id) = 'published',
    'demo seed restored published'
  );
  PERFORM set_config('request.jwt.claim.sub', '', true);
END;
$$;

-- Teardown fixtures (keep seed DEMO intact)
DELETE FROM public.admin_activity_log
WHERE entity_id IN (
  'b4600000-0000-4000-8000-0000000000d1',
  'b4600000-0000-4000-8000-0000000000d2',
  'b4600000-0000-4000-8000-0000000000d3',
  'b4600000-0000-4000-8000-0000000000e1',
  'b4600000-0000-4000-8000-0000000000a1',
  'b4600000-0000-4000-8000-000000000081'
);
DELETE FROM public.listing_photos
WHERE listing_id IN (
  'b4600000-0000-4000-8000-0000000000d1',
  'b4600000-0000-4000-8000-0000000000d2',
  'b4600000-0000-4000-8000-0000000000d3',
  'b4600000-0000-4000-8000-0000000000e1',
  'b4600000-0000-4000-8000-0000000000a1',
  'b4600000-0000-4000-8000-000000000081'
);
DELETE FROM public.machine_details
WHERE listing_id IN (
  'b4600000-0000-4000-8000-0000000000d1',
  'b4600000-0000-4000-8000-0000000000d2',
  'b4600000-0000-4000-8000-0000000000d3',
  'b4600000-0000-4000-8000-0000000000a1',
  'b4600000-0000-4000-8000-000000000081'
);
DELETE FROM public.rural_property_details
WHERE listing_id = 'b4600000-0000-4000-8000-0000000000e1';
DELETE FROM public.listings
WHERE id IN (
  'b4600000-0000-4000-8000-0000000000d1',
  'b4600000-0000-4000-8000-0000000000d2',
  'b4600000-0000-4000-8000-0000000000d3',
  'b4600000-0000-4000-8000-0000000000e1',
  'b4600000-0000-4000-8000-0000000000a1',
  'b4600000-0000-4000-8000-000000000081'
);
DELETE FROM public.profiles
WHERE id IN (
  'b1600000-0000-4000-8000-000000000001',
  'b1600000-0000-4000-8000-000000000002',
  'b1600000-0000-4000-8000-000000000003'
);

SELECT 'block4_phase46_publication_media_gate_tests OK' AS result;
