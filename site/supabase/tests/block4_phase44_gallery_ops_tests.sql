-- Part 5.2 / Block 4 / Phase 4.4: cover + reorder RPC tests.
-- Run via: npm run test:db-listing-photo-gallery
-- Repeatable without reset between consecutive runs.

\set ON_ERROR_STOP on

CREATE OR REPLACE FUNCTION pg_temp.assert_true(condition boolean, message text)
RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  IF NOT condition THEN RAISE EXCEPTION 'assertion failed: %', message; END IF;
END;
$$;

-- Cleanup prior runs
DELETE FROM public.listing_photos
WHERE listing_id IN (
  'b4400000-0000-4000-8000-000000000001',
  'b4400000-0000-4000-8000-000000000002'
);
DELETE FROM public.listings
WHERE id IN (
  'b4400000-0000-4000-8000-000000000001',
  'b4400000-0000-4000-8000-000000000002'
);
DELETE FROM public.profiles
WHERE id IN (
  'b1400000-0000-4000-8000-000000000001',
  'b1400000-0000-4000-8000-000000000002',
  'b1400000-0000-4000-8000-000000000003'
);

SET session_replication_role = replica;
INSERT INTO public.profiles (id, role) VALUES
  ('b1400000-0000-4000-8000-000000000001', 'admin'),
  ('b1400000-0000-4000-8000-000000000002', 'editor'),
  ('b1400000-0000-4000-8000-000000000003', 'user')
ON CONFLICT (id) DO UPDATE SET role = EXCLUDED.role;
SET session_replication_role = DEFAULT;

INSERT INTO public.listings (
  id, listing_type, title, slug, description, city, state, publication_status, version
) VALUES
  (
    'b4400000-0000-4000-8000-000000000001',
    'machine',
    'Phase44 Gallery Draft',
    'phase44-gallery-draft',
    'desc',
    'Teresina',
    'PI',
    'draft',
    1
  ),
  (
    'b4400000-0000-4000-8000-000000000002',
    'machine',
    'Phase44 Gallery Archived',
    'phase44-gallery-archived',
    'desc',
    'Teresina',
    'PI',
    'archived',
    1
  )
ON CONFLICT (id) DO UPDATE
SET publication_status = EXCLUDED.publication_status,
    title = EXCLUDED.title,
    slug = EXCLUDED.slug;

DO $$
BEGIN
  PERFORM pg_temp.assert_true(public.listing_photo_max_count() = 15, 'max count is 15');
  PERFORM pg_temp.assert_true(
    EXISTS (
      SELECT 1 FROM pg_proc p
      JOIN pg_namespace n ON n.oid = p.pronamespace
      WHERE n.nspname = 'public' AND p.proname = 'set_listing_photo_cover'
    ),
    'set_listing_photo_cover exists'
  );
  PERFORM pg_temp.assert_true(
    EXISTS (
      SELECT 1 FROM pg_proc p
      JOIN pg_namespace n ON n.oid = p.pronamespace
      WHERE n.nspname = 'public' AND p.proname = 'reorder_listing_photos'
    ),
    'reorder_listing_photos exists'
  );
  PERFORM pg_temp.assert_true(
    EXISTS (
      SELECT 1
      FROM unnest(enum_range(NULL::public.admin_activity_action)) AS v(label)
      WHERE v.label::text = 'listing_photo_cover_changed'
    ),
    'cover audit enum'
  );
  PERFORM pg_temp.assert_true(
    EXISTS (
      SELECT 1
      FROM unnest(enum_range(NULL::public.admin_activity_action)) AS v(label)
      WHERE v.label::text = 'listing_photos_reordered'
    ),
    'reorder audit enum'
  );
END;
$$;

-- Seed three photos as admin
DO $$
DECLARE
  r record;
BEGIN
  PERFORM set_config('request.jwt.claim.sub', 'b1400000-0000-4000-8000-000000000001', true);
  SELECT * INTO r FROM public.append_listing_photo(
    'b4400000-0000-4000-8000-000000000001',
    'c4400000-0000-4000-8000-0000000000a1',
    'b4400000-0000-4000-8000-000000000001/c4400000-0000-4000-8000-0000000000a1.jpg',
    'one'
  );
  PERFORM pg_temp.assert_true(r.ok AND r.is_cover AND r.photo_position = 0, 'first photo cover at 0');

  SELECT * INTO r FROM public.append_listing_photo(
    'b4400000-0000-4000-8000-000000000001',
    'c4400000-0000-4000-8000-0000000000a2',
    'b4400000-0000-4000-8000-000000000001/c4400000-0000-4000-8000-0000000000a2.jpg',
    'two'
  );
  PERFORM pg_temp.assert_true(r.ok AND NOT r.is_cover AND r.photo_position = 1, 'second photo position 1');

  SELECT * INTO r FROM public.append_listing_photo(
    'b4400000-0000-4000-8000-000000000001',
    'c4400000-0000-4000-8000-0000000000a3',
    'b4400000-0000-4000-8000-000000000001/c4400000-0000-4000-8000-0000000000a3.png',
    'three'
  );
  PERFORM pg_temp.assert_true(r.ok AND r.photo_position = 2, 'third photo position 2');
END;
$$;

-- Forbidden for plain user
DO $$
DECLARE
  r record;
BEGIN
  PERFORM set_config('request.jwt.claim.sub', 'b1400000-0000-4000-8000-000000000003', true);
  SELECT * INTO r FROM public.set_listing_photo_cover(
    'b4400000-0000-4000-8000-000000000001',
    'c4400000-0000-4000-8000-0000000000a2'
  );
  PERFORM pg_temp.assert_true(NOT r.ok AND r.reason = 'forbidden', 'user cannot set cover');

  SELECT * INTO r FROM public.reorder_listing_photos(
    'b4400000-0000-4000-8000-000000000001',
    ARRAY[
      'c4400000-0000-4000-8000-0000000000a3'::uuid,
      'c4400000-0000-4000-8000-0000000000a1'::uuid,
      'c4400000-0000-4000-8000-0000000000a2'::uuid
    ]
  );
  PERFORM pg_temp.assert_true(NOT r.ok AND r.reason = 'forbidden', 'user cannot reorder');
END;
$$;

-- Editor can set cover + reorder
DO $$
DECLARE
  r record;
  cover_id uuid;
  ordered_ids uuid[];
BEGIN
  PERFORM set_config('request.jwt.claim.sub', 'b1400000-0000-4000-8000-000000000002', true);

  SELECT * INTO r FROM public.set_listing_photo_cover(
    'b4400000-0000-4000-8000-000000000001',
    'c4400000-0000-4000-8000-0000000000a2'
  );
  PERFORM pg_temp.assert_true(r.ok AND r.photo_id = 'c4400000-0000-4000-8000-0000000000a2'::uuid, 'editor sets cover');

  SELECT id INTO cover_id FROM public.listing_photos
  WHERE listing_id = 'b4400000-0000-4000-8000-000000000001' AND is_cover;
  PERFORM pg_temp.assert_true(cover_id = 'c4400000-0000-4000-8000-0000000000a2'::uuid, 'exactly one cover a2');
  PERFORM pg_temp.assert_true(
    (SELECT count(*) FROM public.listing_photos
     WHERE listing_id = 'b4400000-0000-4000-8000-000000000001' AND is_cover) = 1,
    'single cover invariant'
  );

  SELECT * INTO r FROM public.reorder_listing_photos(
    'b4400000-0000-4000-8000-000000000001',
    ARRAY[
      'c4400000-0000-4000-8000-0000000000a3'::uuid,
      'c4400000-0000-4000-8000-0000000000a1'::uuid,
      'c4400000-0000-4000-8000-0000000000a2'::uuid
    ]
  );
  PERFORM pg_temp.assert_true(r.ok, 'editor reorder ok');

  SELECT array_agg(id ORDER BY position) INTO ordered_ids
  FROM public.listing_photos
  WHERE listing_id = 'b4400000-0000-4000-8000-000000000001';
  PERFORM pg_temp.assert_true(
    ordered_ids = ARRAY[
      'c4400000-0000-4000-8000-0000000000a3'::uuid,
      'c4400000-0000-4000-8000-0000000000a1'::uuid,
      'c4400000-0000-4000-8000-0000000000a2'::uuid
    ],
    'positions contiguous after reorder'
  );
  PERFORM pg_temp.assert_true(
    (SELECT array_agg(position ORDER BY position)
     FROM public.listing_photos
     WHERE listing_id = 'b4400000-0000-4000-8000-000000000001')
    = ARRAY[0,1,2],
    'positions are 0..n-1'
  );
  -- Cover preserved through reorder
  PERFORM pg_temp.assert_true(
    (SELECT is_cover FROM public.listing_photos
     WHERE id = 'c4400000-0000-4000-8000-0000000000a2') = true,
    'cover survives reorder'
  );
END;
$$;

-- Stale / incomplete set → conflict
DO $$
DECLARE
  r record;
BEGIN
  PERFORM set_config('request.jwt.claim.sub', 'b1400000-0000-4000-8000-000000000001', true);
  SELECT * INTO r FROM public.reorder_listing_photos(
    'b4400000-0000-4000-8000-000000000001',
    ARRAY[
      'c4400000-0000-4000-8000-0000000000a1'::uuid,
      'c4400000-0000-4000-8000-0000000000a2'::uuid
    ]
  );
  PERFORM pg_temp.assert_true(NOT r.ok AND r.reason = 'conflict', 'partial set is conflict');

  SELECT * INTO r FROM public.reorder_listing_photos(
    'b4400000-0000-4000-8000-000000000001',
    ARRAY[
      'c4400000-0000-4000-8000-0000000000a1'::uuid,
      'c4400000-0000-4000-8000-0000000000a2'::uuid,
      'c4400000-0000-4000-8000-000000000099'::uuid
    ]
  );
  PERFORM pg_temp.assert_true(NOT r.ok AND r.reason = 'conflict', 'unknown id is conflict');

  SELECT * INTO r FROM public.set_listing_photo_cover(
    'b4400000-0000-4000-8000-000000000001',
    'c4400000-0000-4000-8000-000000000099'
  );
  PERFORM pg_temp.assert_true(NOT r.ok AND r.reason = 'conflict', 'missing photo cover is conflict');
END;
$$;

-- Archived denied
DO $$
DECLARE
  r record;
BEGIN
  PERFORM set_config('request.jwt.claim.sub', 'b1400000-0000-4000-8000-000000000001', true);
  SELECT * INTO r FROM public.append_listing_photo(
    'b4400000-0000-4000-8000-000000000002',
    'c4400000-0000-4000-8000-0000000000b1',
    'b4400000-0000-4000-8000-000000000002/c4400000-0000-4000-8000-0000000000b1.jpg',
    NULL
  );
  PERFORM pg_temp.assert_true(r.ok = true, 'append archived allowed');

  SELECT * INTO r FROM public.set_listing_photo_cover(
    'b4400000-0000-4000-8000-000000000002',
    'c4400000-0000-4000-8000-0000000000b1'
  );
  PERFORM pg_temp.assert_true(r.ok = true, 'cover archived allowed');

  SELECT * INTO r FROM public.reorder_listing_photos(
    'b4400000-0000-4000-8000-000000000002',
    ARRAY['c4400000-0000-4000-8000-0000000000b1'::uuid]
  );
  PERFORM pg_temp.assert_true(r.ok = true, 'reorder archived allowed');
END;
$$;

-- Photo limit at 15
DO $$
DECLARE
  r record;
  i integer;
  pid uuid;
  path text;
BEGIN
  PERFORM set_config('request.jwt.claim.sub', 'b1400000-0000-4000-8000-000000000001', true);
  -- Draft already has 3 photos; add 12 more → 15, then fail.
  FOR i IN 4..15 LOOP
    pid := (
      'c4400000-0000-4000-8000-' || lpad((100000000000 + i)::text, 12, '0')
    )::uuid;
    path := 'b4400000-0000-4000-8000-000000000001/' || pid::text || '.jpg';
    SELECT * INTO r FROM public.append_listing_photo(
      'b4400000-0000-4000-8000-000000000001',
      pid,
      path,
      NULL
    );
    PERFORM pg_temp.assert_true(r.ok, format('append photo #%s', i));
  END LOOP;

  PERFORM pg_temp.assert_true(
    (SELECT count(*) FROM public.listing_photos
     WHERE listing_id = 'b4400000-0000-4000-8000-000000000001') = 15,
    'exactly 15 photos'
  );

  pid := 'c4400000-0000-4000-8000-0000000000ff'::uuid;
  path := 'b4400000-0000-4000-8000-000000000001/' || pid::text || '.jpg';
  SELECT * INTO r FROM public.append_listing_photo(
    'b4400000-0000-4000-8000-000000000001',
    pid,
    path,
    NULL
  );
  PERFORM pg_temp.assert_true(NOT r.ok AND r.reason = 'limit_reached', '16th photo denied');
END;
$$;

-- Teardown
DELETE FROM public.listing_photos
WHERE listing_id IN (
  'b4400000-0000-4000-8000-000000000001',
  'b4400000-0000-4000-8000-000000000002'
);
DELETE FROM public.listings
WHERE id IN (
  'b4400000-0000-4000-8000-000000000001',
  'b4400000-0000-4000-8000-000000000002'
);
DELETE FROM public.profiles
WHERE id IN (
  'b1400000-0000-4000-8000-000000000001',
  'b1400000-0000-4000-8000-000000000002',
  'b1400000-0000-4000-8000-000000000003'
);

SELECT 'block4_phase44_gallery_ops_tests OK' AS status;
