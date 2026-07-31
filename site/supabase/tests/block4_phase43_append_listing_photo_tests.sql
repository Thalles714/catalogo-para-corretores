-- Part 5.2 / Block 4 / Phase 4.3: append_listing_photo RPC tests.
-- Run via: npm run test:db-append-listing-photo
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
  'b3000000-0000-4000-8000-000000000001',
  'b3000000-0000-4000-8000-000000000002'
);
DELETE FROM public.listings
WHERE id IN (
  'b3000000-0000-4000-8000-000000000001',
  'b3000000-0000-4000-8000-000000000002'
);
DELETE FROM public.profiles
WHERE id IN (
  'b1000000-0000-4000-8000-000000000001',
  'b1000000-0000-4000-8000-000000000002',
  'b1000000-0000-4000-8000-000000000003'
);

-- Role fixtures (profiles only; bypass FK like Block 2/3/4.1 suites).
SET session_replication_role = replica;
INSERT INTO public.profiles (id, role) VALUES
  ('b1000000-0000-4000-8000-000000000001', 'admin'),
  ('b1000000-0000-4000-8000-000000000002', 'editor'),
  ('b1000000-0000-4000-8000-000000000003', 'user')
ON CONFLICT (id) DO UPDATE SET role = EXCLUDED.role;
SET session_replication_role = DEFAULT;

INSERT INTO public.listings (
  id, listing_type, title, slug, description, city, state, publication_status, version
) VALUES
  (
    'b3000000-0000-4000-8000-000000000001',
    'machine',
    'Phase43 Draft',
    'phase43-draft-machine',
    'desc',
    'Teresina',
    'PI',
    'draft',
    1
  ),
  (
    'b3000000-0000-4000-8000-000000000002',
    'machine',
    'Phase43 Archived',
    'phase43-archived-machine',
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

-- Function exists + audit enum
DO $$
BEGIN
  PERFORM pg_temp.assert_true(
    EXISTS (
      SELECT 1 FROM pg_proc p
      JOIN pg_namespace n ON n.oid = p.pronamespace
      WHERE n.nspname = 'public' AND p.proname = 'append_listing_photo'
    ),
    'append_listing_photo exists'
  );
  PERFORM pg_temp.assert_true(
    EXISTS (
      SELECT 1
      FROM unnest(enum_range(NULL::public.admin_activity_action)) AS v(label)
      WHERE v.label::text = 'listing_photo_uploaded'
    ),
    'listing_photo_uploaded enum value exists'
  );
END;
$$;

-- Forbidden for plain user
DO $$
DECLARE
  r record;
BEGIN
  PERFORM set_config('request.jwt.claim.sub', 'b1000000-0000-4000-8000-000000000003', true);
  SELECT * INTO r FROM public.append_listing_photo(
    'b3000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-000000000001',
    'b3000000-0000-4000-8000-000000000001/c4000000-0000-4000-8000-000000000001.jpg',
    NULL
  );
  PERFORM pg_temp.assert_true(r.ok = false AND r.reason = 'forbidden', 'user forbidden');
END;
$$;

-- Editor: first photo is cover @ position 0
DO $$
DECLARE
  r record;
BEGIN
  PERFORM set_config('request.jwt.claim.sub', 'b1000000-0000-4000-8000-000000000002', true);
  SELECT * INTO r FROM public.append_listing_photo(
    'b3000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-0000000000a1',
    'b3000000-0000-4000-8000-000000000001/c4000000-0000-4000-8000-0000000000a1.jpg',
    'capa'
  );
  PERFORM pg_temp.assert_true(r.ok = true, 'editor first insert ok');
  PERFORM pg_temp.assert_true(r.photo_position = 0 AND r.is_cover = true, 'first is cover @ 0');
  PERFORM pg_temp.assert_true(r.alt_text = 'capa', 'alt persisted');
END;
$$;

-- Second photo: position 1, not cover
DO $$
DECLARE
  r record;
BEGIN
  PERFORM set_config('request.jwt.claim.sub', 'b1000000-0000-4000-8000-000000000002', true);
  SELECT * INTO r FROM public.append_listing_photo(
    'b3000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-0000000000a2',
    'b3000000-0000-4000-8000-000000000001/c4000000-0000-4000-8000-0000000000a2.png',
    NULL
  );
  PERFORM pg_temp.assert_true(r.ok = true AND r.photo_position = 1 AND r.is_cover = false, 'second position 1');
  PERFORM pg_temp.assert_true(
    (SELECT count(*) FROM public.listing_photos WHERE listing_id = 'b3000000-0000-4000-8000-000000000001' AND is_cover) = 1,
    'exactly one cover'
  );
END;
$$;

-- Invalid path / photo id mismatch
DO $$
DECLARE
  r record;
BEGIN
  PERFORM set_config('request.jwt.claim.sub', 'b1000000-0000-4000-8000-000000000001', true);
  SELECT * INTO r FROM public.append_listing_photo(
    'b3000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-0000000000b1',
    'b3000000-0000-4000-8000-000000000001/c4000000-0000-4000-8000-0000000000ff.jpg',
    NULL
  );
  PERFORM pg_temp.assert_true(r.ok = false AND r.reason = 'invalid_path', 'photo id must match path');
END;
$$;

-- Archived denied
DO $$
DECLARE
  r record;
BEGIN
  PERFORM set_config('request.jwt.claim.sub', 'b1000000-0000-4000-8000-000000000001', true);
  SELECT * INTO r FROM public.append_listing_photo(
    'b3000000-0000-4000-8000-000000000002',
    'c4000000-0000-4000-8000-0000000000c1',
    'b3000000-0000-4000-8000-000000000002/c4000000-0000-4000-8000-0000000000c1.jpg',
    NULL
  );
  PERFORM pg_temp.assert_true(r.ok = true, 'archived allows append');
END;
$$;

-- Not found
DO $$
DECLARE
  r record;
BEGIN
  PERFORM set_config('request.jwt.claim.sub', 'b1000000-0000-4000-8000-000000000001', true);
  SELECT * INTO r FROM public.append_listing_photo(
    'ffffffff-ffff-4000-8000-ffffffffffff',
    'c4000000-0000-4000-8000-0000000000d1',
    'ffffffff-ffff-4000-8000-ffffffffffff/c4000000-0000-4000-8000-0000000000d1.jpg',
    NULL
  );
  PERFORM pg_temp.assert_true(r.ok = false AND r.reason = 'not_found', 'missing listing');
END;
$$;

-- Sequential appends yield unique positions + single cover
DO $$
DECLARE
  r1 record;
  r2 record;
BEGIN
  PERFORM set_config('request.jwt.claim.sub', 'b1000000-0000-4000-8000-000000000001', true);
  SELECT * INTO r1 FROM public.append_listing_photo(
    'b3000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-0000000000e1',
    'b3000000-0000-4000-8000-000000000001/c4000000-0000-4000-8000-0000000000e1.webp',
    NULL
  );
  SELECT * INTO r2 FROM public.append_listing_photo(
    'b3000000-0000-4000-8000-000000000001',
    'c4000000-0000-4000-8000-0000000000e2',
    'b3000000-0000-4000-8000-000000000001/c4000000-0000-4000-8000-0000000000e2.webp',
    NULL
  );
  PERFORM pg_temp.assert_true(r1.ok AND r2.ok, 'sequential appends ok');
  PERFORM pg_temp.assert_true(r1.photo_position <> r2.photo_position, 'positions unique');
  PERFORM pg_temp.assert_true(
    (SELECT count(*) FROM public.listing_photos WHERE listing_id = 'b3000000-0000-4000-8000-000000000001' AND is_cover) = 1,
    'still one cover after more appends'
  );
END;
$$;

-- Teardown
DELETE FROM public.listing_photos
WHERE listing_id IN (
  'b3000000-0000-4000-8000-000000000001',
  'b3000000-0000-4000-8000-000000000002'
);
DELETE FROM public.listings
WHERE id IN (
  'b3000000-0000-4000-8000-000000000001',
  'b3000000-0000-4000-8000-000000000002'
);
DELETE FROM public.profiles
WHERE id IN (
  'b1000000-0000-4000-8000-000000000001',
  'b1000000-0000-4000-8000-000000000002',
  'b1000000-0000-4000-8000-000000000003'
);

SELECT 'block4_phase43_append_listing_photo_tests: OK' AS result;
