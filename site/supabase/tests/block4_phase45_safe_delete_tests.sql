-- Part 5.2 / Block 4 / Phase 4.5: prepare/finalize delete + policy tests.
-- Run via: npm run test:db-listing-photo-delete
-- Repeatable without reset between consecutive runs.

\set ON_ERROR_STOP on

CREATE OR REPLACE FUNCTION pg_temp.assert_true(condition boolean, message text)
RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  IF NOT condition THEN RAISE EXCEPTION 'assertion failed: %', message; END IF;
END;
$$;

-- Cleanup prior runs (Modelo A: banners have no image_id / listing_id)

DELETE FROM public.listing_photos
WHERE listing_id IN (
  'b4500000-0000-4000-8000-0000000000d1',
  'b4500000-0000-4000-8000-0000000000e1',
  'b4500000-0000-4000-8000-0000000000f1',
  'b4500000-0000-4000-8000-0000000000b1'
);
DELETE FROM public.listings
WHERE id IN (
  'b4500000-0000-4000-8000-0000000000d1',
  'b4500000-0000-4000-8000-0000000000e1',
  'b4500000-0000-4000-8000-0000000000f1',
  'b4500000-0000-4000-8000-0000000000b1'
);
DELETE FROM public.profiles
WHERE id IN (
  'b1500000-0000-4000-8000-000000000001',
  'b1500000-0000-4000-8000-000000000002',
  'b1500000-0000-4000-8000-000000000003'
);

SET session_replication_role = replica;
INSERT INTO public.profiles (id, role) VALUES
  ('b1500000-0000-4000-8000-000000000001', 'admin'),
  ('b1500000-0000-4000-8000-000000000002', 'editor'),
  ('b1500000-0000-4000-8000-000000000003', 'user')
ON CONFLICT (id) DO UPDATE SET role = EXCLUDED.role;
SET session_replication_role = DEFAULT;

INSERT INTO public.listings (
  id, listing_type, title, slug, description, city, state, publication_status, version
) VALUES
  (
    'b4500000-0000-4000-8000-0000000000d1', 'machine', 'Phase45 Draft',
    'phase45-draft', 'desc', 'Teresina', 'PI', 'draft', 1
  ),
  (
    'b4500000-0000-4000-8000-0000000000e1', 'machine', 'Phase45 Published',
    'phase45-pub', 'desc', 'Teresina', 'PI', 'published', 1
  ),
  (
    'b4500000-0000-4000-8000-0000000000f1', 'machine', 'Phase45 Archived',
    'phase45-arch', 'desc', 'Teresina', 'PI', 'archived', 1
  ),
  (
    'b4500000-0000-4000-8000-0000000000b1', 'machine', 'Phase45 Other',
    'phase45-other', 'desc', 'Teresina', 'PI', 'draft', 1
  )
ON CONFLICT (id) DO UPDATE
SET publication_status = EXCLUDED.publication_status,
    title = EXCLUDED.title,
    slug = EXCLUDED.slug;

DO $$
BEGIN
  PERFORM pg_temp.assert_true(
    EXISTS (
      SELECT 1 FROM pg_proc p
      JOIN pg_namespace n ON n.oid = p.pronamespace
      WHERE n.nspname = 'public' AND p.proname = 'prepare_listing_photo_delete'
    ),
    'prepare_listing_photo_delete exists'
  );
  PERFORM pg_temp.assert_true(
    EXISTS (
      SELECT 1 FROM pg_proc p
      JOIN pg_namespace n ON n.oid = p.pronamespace
      WHERE n.nspname = 'public' AND p.proname = 'finalize_listing_photo_delete'
    ),
    'finalize_listing_photo_delete exists'
  );
  PERFORM pg_temp.assert_true(
    EXISTS (
      SELECT 1 FROM pg_policies
      WHERE schemaname = 'public'
        AND tablename = 'listing_photos'
        AND policyname = 'listing_photos_delete_catalog_manager'
    ),
    'listing_photos DELETE policy'
  );
  PERFORM pg_temp.assert_true(
    has_table_privilege('authenticated', 'public.listing_photos', 'DELETE'),
    'authenticated has DELETE on listing_photos'
  );
  PERFORM pg_temp.assert_true(
    EXISTS (
      SELECT 1 FROM pg_policies
      WHERE schemaname = 'storage'
        AND tablename = 'objects'
        AND policyname = 'listing_images_delete_catalog_manager'
        AND coalesce(qual, '') ILIKE '%jpg|jpeg|png|webp%'
    ),
    'Storage DELETE hardened to path contract'
  );
  PERFORM pg_temp.assert_true(
    EXISTS (
      SELECT 1 FROM unnest(enum_range(NULL::public.admin_activity_action)) AS v(label)
      WHERE v.label::text = 'listing_photo_deleted'
    ),
    'listing_photo_deleted enum'
  );
  PERFORM pg_temp.assert_true(
    EXISTS (
      SELECT 1 FROM unnest(enum_range(NULL::public.admin_activity_action)) AS v(label)
      WHERE v.label::text = 'listing_photo_delete_partial'
    ),
    'listing_photo_delete_partial enum'
  );
END;
$$;

-- Seed photos as admin via append
DO $$
DECLARE
  r record;
BEGIN
  PERFORM set_config('request.jwt.claim.sub', 'b1500000-0000-4000-8000-000000000001', true);

  SELECT * INTO r FROM public.append_listing_photo(
    'b4500000-0000-4000-8000-0000000000d1',
    'c4500000-0000-4000-8000-0000000000a1',
    'b4500000-0000-4000-8000-0000000000d1/c4500000-0000-4000-8000-0000000000a1.jpg',
    'A'
  );
  PERFORM pg_temp.assert_true(r.ok AND r.is_cover, 'draft photo A cover');

  SELECT * INTO r FROM public.append_listing_photo(
    'b4500000-0000-4000-8000-0000000000d1',
    'c4500000-0000-4000-8000-0000000000a2',
    'b4500000-0000-4000-8000-0000000000d1/c4500000-0000-4000-8000-0000000000a2.jpg',
    'B'
  );
  PERFORM pg_temp.assert_true(r.ok AND r.photo_position = 1, 'draft photo B');

  SELECT * INTO r FROM public.append_listing_photo(
    'b4500000-0000-4000-8000-0000000000d1',
    'c4500000-0000-4000-8000-0000000000a3',
    'b4500000-0000-4000-8000-0000000000d1/c4500000-0000-4000-8000-0000000000a3.jpg',
    'C'
  );
  PERFORM pg_temp.assert_true(r.ok AND r.photo_position = 2, 'draft photo C');

  SELECT * INTO r FROM public.append_listing_photo(
    'b4500000-0000-4000-8000-0000000000e1',
    'c4500000-0000-4000-8000-0000000000e1',
    'b4500000-0000-4000-8000-0000000000e1/c4500000-0000-4000-8000-0000000000e1.jpg',
    'Only'
  );
  PERFORM pg_temp.assert_true(r.ok, 'published single photo');

  SELECT * INTO r FROM public.append_listing_photo(
    'b4500000-0000-4000-8000-0000000000b1',
    'c4500000-0000-4000-8000-0000000000b1',
    'b4500000-0000-4000-8000-0000000000b1/c4500000-0000-4000-8000-0000000000b1.jpg',
    'Other'
  );
  PERFORM pg_temp.assert_true(r.ok, 'other listing photo');
END;
$$;

-- Archived photo via direct insert (append rejects archived)
INSERT INTO public.listing_photos (id, listing_id, storage_path, position, is_cover, alt_text)
VALUES (
  'c4500000-0000-4000-8000-0000000000f1',
  'b4500000-0000-4000-8000-0000000000f1',
  'b4500000-0000-4000-8000-0000000000f1/c4500000-0000-4000-8000-0000000000f1.jpg',
  0, true, 'Arch'
)
ON CONFLICT (id) DO NOTHING;

-- Modelo A: home_hero_slots has no listing_photos coupling (listing_id/image_id dropped).

-- User forbidden
DO $$
DECLARE
  r record;
BEGIN
  PERFORM set_config('request.jwt.claim.sub', 'b1500000-0000-4000-8000-000000000003', true);
  SELECT * INTO r FROM public.prepare_listing_photo_delete(
    'b4500000-0000-4000-8000-0000000000d1',
    'c4500000-0000-4000-8000-0000000000a2'
  );
  PERFORM pg_temp.assert_true(NOT r.ok AND r.reason = 'forbidden', 'user prepare forbidden');
END;
$$;

-- Editor prepare + rules
DO $$
DECLARE
  r record;
BEGIN
  PERFORM set_config('request.jwt.claim.sub', 'b1500000-0000-4000-8000-000000000002', true);

  SELECT * INTO r FROM public.prepare_listing_photo_delete(
    'b4500000-0000-4000-8000-0000000000d1',
    'c4500000-0000-4000-8000-0000000000a2'
  );
  PERFORM pg_temp.assert_true(
    r.ok
    AND r.storage_path = 'b4500000-0000-4000-8000-0000000000d1/c4500000-0000-4000-8000-0000000000a2.jpg'
    AND r.was_cover = false
    AND r.remaining_count = 2
    AND r.already_deleted = false,
    'editor prepare returns path'
  );

  SELECT * INTO r FROM public.prepare_listing_photo_delete(
    'b4500000-0000-4000-8000-0000000000e1',
    'c4500000-0000-4000-8000-0000000000e1'
  );
  PERFORM pg_temp.assert_true(
    NOT r.ok AND r.reason = 'last_published_photo',
    'prepare blocks last published'
  );

  SELECT * INTO r FROM public.prepare_listing_photo_delete(
    'b4500000-0000-4000-8000-0000000000f1',
    'c4500000-0000-4000-8000-0000000000f1'
  );
  PERFORM pg_temp.assert_true(r.ok = true, 'prepare allows archived');

  SELECT * INTO r FROM public.prepare_listing_photo_delete(
    'b4500000-0000-4000-8000-0000000000d1',
    'c4500000-0000-4000-8000-0000000000b1'
  );
  PERFORM pg_temp.assert_true(
    NOT r.ok AND r.reason = 'photo_not_in_listing',
    'prepare rejects cross-listing photo'
  );
END;
$$;

-- Finalize middle → compact; then cover; then last draft; idempotent
DO $$
DECLARE
  r record;
  cover_id uuid;
  positions integer[];
BEGIN
  PERFORM set_config('request.jwt.claim.sub', 'b1500000-0000-4000-8000-000000000002', true);

  SELECT * INTO r FROM public.finalize_listing_photo_delete(
    'b4500000-0000-4000-8000-0000000000d1',
    'c4500000-0000-4000-8000-0000000000a2'
  );
  PERFORM pg_temp.assert_true(r.ok AND r.remaining_count = 2, 'finalize middle photo');

  SELECT array_agg(position ORDER BY position) INTO positions
  FROM public.listing_photos
  WHERE listing_id = 'b4500000-0000-4000-8000-0000000000d1';
  PERFORM pg_temp.assert_true(positions = ARRAY[0, 1], 'positions compacted 0..1');

  SELECT id INTO cover_id FROM public.listing_photos
  WHERE listing_id = 'b4500000-0000-4000-8000-0000000000d1' AND is_cover;
  PERFORM pg_temp.assert_true(
    cover_id = 'c4500000-0000-4000-8000-0000000000a1'::uuid,
    'cover remains a1 after middle delete'
  );

  -- Delete cover a1 → a3 becomes cover
  SELECT * INTO r FROM public.finalize_listing_photo_delete(
    'b4500000-0000-4000-8000-0000000000d1',
    'c4500000-0000-4000-8000-0000000000a1'
  );
  PERFORM pg_temp.assert_true(r.ok AND r.remaining_count = 1, 'finalize cover');
  PERFORM pg_temp.assert_true(
    r.cover_photo_id = 'c4500000-0000-4000-8000-0000000000a3'::uuid,
    'successor a3 is cover'
  );

  SELECT * INTO r FROM public.finalize_listing_photo_delete(
    'b4500000-0000-4000-8000-0000000000d1',
    'c4500000-0000-4000-8000-0000000000a3'
  );
  PERFORM pg_temp.assert_true(r.ok AND r.remaining_count = 0, 'draft may delete last photo');

  SELECT * INTO r FROM public.prepare_listing_photo_delete(
    'b4500000-0000-4000-8000-0000000000d1',
    'c4500000-0000-4000-8000-0000000000a3'
  );
  PERFORM pg_temp.assert_true(r.ok AND r.already_deleted, 'prepare already_deleted');

  SELECT * INTO r FROM public.finalize_listing_photo_delete(
    'b4500000-0000-4000-8000-0000000000d1',
    'c4500000-0000-4000-8000-0000000000a3'
  );
  PERFORM pg_temp.assert_true(r.ok AND r.already_deleted, 'finalize already_deleted');

  SELECT * INTO r FROM public.finalize_listing_photo_delete(
    'b4500000-0000-4000-8000-0000000000e1',
    'c4500000-0000-4000-8000-0000000000e1'
  );
  PERFORM pg_temp.assert_true(
    NOT r.ok AND r.reason = 'last_published_photo',
    'finalize blocks last published'
  );
END;
$$;

-- Published with 2 photos: delete cover; Destaques must stay untouched (no FK).
DO $$
DECLARE
  r record;
  hero_before text;
  hero_after text;
BEGIN
  PERFORM set_config('request.jwt.claim.sub', 'b1500000-0000-4000-8000-000000000001', true);

  SELECT * INTO r FROM public.append_listing_photo(
    'b4500000-0000-4000-8000-0000000000e1',
    'c4500000-0000-4000-8000-0000000000e2',
    'b4500000-0000-4000-8000-0000000000e1/c4500000-0000-4000-8000-0000000000e2.jpg',
    'Second'
  );
  PERFORM pg_temp.assert_true(r.ok, 'add second published photo');

  SELECT coalesce(title, '') || '|' || coalesce(highlight_storage_path, '') || '|' || is_active::text
  INTO hero_before
  FROM public.home_hero_slots WHERE slot = 1;

  SELECT * INTO r FROM public.finalize_listing_photo_delete(
    'b4500000-0000-4000-8000-0000000000e1',
    'c4500000-0000-4000-8000-0000000000e1'
  );
  PERFORM pg_temp.assert_true(r.ok AND r.remaining_count = 1, 'finalize published cover delete');

  SELECT coalesce(title, '') || '|' || coalesce(highlight_storage_path, '') || '|' || is_active::text
  INTO hero_after
  FROM public.home_hero_slots WHERE slot = 1;
  PERFORM pg_temp.assert_true(hero_before IS NOT DISTINCT FROM hero_after, 'hero slot unchanged by listing photo delete');

  SELECT * INTO r FROM public.finalize_listing_photo_delete(
    'b4500000-0000-4000-8000-0000000000e1',
    'c4500000-0000-4000-8000-0000000000e2'
  );
  PERFORM pg_temp.assert_true(
    NOT r.ok AND r.reason = 'last_published_photo',
    'still blocks last published after cover delete'
  );
END;
$$;

-- Teardown (Modelo A: no hero listing coupling to clear)

DELETE FROM public.listing_photos
WHERE listing_id IN (
  'b4500000-0000-4000-8000-0000000000d1',
  'b4500000-0000-4000-8000-0000000000e1',
  'b4500000-0000-4000-8000-0000000000f1',
  'b4500000-0000-4000-8000-0000000000b1'
);
DELETE FROM public.listings
WHERE id IN (
  'b4500000-0000-4000-8000-0000000000d1',
  'b4500000-0000-4000-8000-0000000000e1',
  'b4500000-0000-4000-8000-0000000000f1',
  'b4500000-0000-4000-8000-0000000000b1'
);
DELETE FROM public.profiles
WHERE id IN (
  'b1500000-0000-4000-8000-000000000001',
  'b1500000-0000-4000-8000-000000000002',
  'b1500000-0000-4000-8000-000000000003'
);

SELECT 'block4_phase45_safe_delete_tests: OK' AS result;
