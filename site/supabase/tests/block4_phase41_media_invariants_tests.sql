-- Part 5.2 / Block 4 / Phase 4.1: media invariants, auth, Storage policies,
-- and listing_has_valid_photo foundation (publish gate NOT activated).
-- Run via: npm run test:db-media-invariants
-- Suite must be repeatable without db reset between runs.

\set ON_ERROR_STOP on

CREATE OR REPLACE FUNCTION pg_temp.assert_true(condition boolean, message text)
RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  IF NOT condition THEN RAISE EXCEPTION 'assertion failed: %', message; END IF;
END;
$$;

-- ---------- Idempotent cleanup from prior interrupted runs (M4) ----------
-- protect_delete only honors storage.allow_delete_query inside the same txn.
BEGIN;
SELECT set_config('storage.allow_delete_query', 'true', true);
DELETE FROM storage.objects
WHERE bucket_id IN ('listing-images', 'phase41-other-bucket')
  AND (
    name LIKE 'a2000000-0000-0000-0000-000000000001/%'
    OR name LIKE 'a2000000-0000-0000-0000-000000000002/%'
    OR name LIKE 'not-a-uuid-folder/%'
    OR name LIKE 'ffffffff-ffff-ffff-ffff-ffffffffffff/%'
  );
DELETE FROM storage.buckets WHERE id = 'phase41-other-bucket';
COMMIT;

DELETE FROM public.listing_photos
WHERE id = '55555555-5555-5555-5555-555555555599'
   OR listing_id IN (
     'a2000000-0000-0000-0000-000000000001',
     'a2000000-0000-0000-0000-000000000002'
   );
DELETE FROM public.listings
WHERE id IN (
  'a2000000-0000-0000-0000-000000000001',
  'a2000000-0000-0000-0000-000000000002'
);
DELETE FROM public.profiles
WHERE id IN (
  'a1000000-0000-0000-0000-000000000001',
  'a1000000-0000-0000-0000-000000000002',
  'a1000000-0000-0000-0000-000000000003'
);

-- ---------- Schema invariants ----------
DO $$
BEGIN
  PERFORM pg_temp.assert_true(
    EXISTS (
      SELECT 1 FROM pg_constraint
      WHERE conname = 'listing_photos_storage_path_matches_listing'
        AND conrelid = 'public.listing_photos'::regclass
    ),
    'path-matching CHECK exists'
  );
  PERFORM pg_temp.assert_true(
    EXISTS (
      SELECT 1 FROM pg_indexes
      WHERE schemaname = 'public'
        AND indexname = 'listing_photos_one_cover_per_listing'
    ),
    'one-cover partial unique index exists'
  );
  PERFORM pg_temp.assert_true(
    EXISTS (
      SELECT 1 FROM pg_constraint
      WHERE conname = 'listing_photos_position_unique'
        AND conrelid = 'public.listing_photos'::regclass
    ),
    'position unique constraint exists'
  );
  PERFORM pg_temp.assert_true(
    EXISTS (
      SELECT 1 FROM pg_proc p
      JOIN pg_namespace n ON n.oid = p.pronamespace
      WHERE n.nspname = 'public' AND p.proname = 'listing_has_valid_photo'
    ),
    'listing_has_valid_photo exists'
  );
  PERFORM pg_temp.assert_true(
    EXISTS (
      SELECT 1 FROM pg_policies
      WHERE schemaname = 'storage'
        AND tablename = 'objects'
        AND policyname = 'listing_images_select_published_or_catalog_manager'
    ),
    'storage SELECT policy for published/catalog manager exists'
  );
  PERFORM pg_temp.assert_true(
    EXISTS (
      SELECT 1 FROM pg_policies
      WHERE schemaname = 'storage'
        AND tablename = 'objects'
        AND policyname = 'listing_images_insert_catalog_manager'
    ),
    'storage INSERT policy for catalog managers exists'
  );
  PERFORM pg_temp.assert_true(
    EXISTS (
      SELECT 1 FROM pg_policies
      WHERE schemaname = 'storage'
        AND tablename = 'objects'
        AND policyname = 'listing_images_delete_catalog_manager'
    ),
    'storage DELETE policy for catalog managers exists'
  );
  PERFORM pg_temp.assert_true(
    NOT EXISTS (
      SELECT 1 FROM pg_policies
      WHERE schemaname = 'storage'
        AND tablename = 'objects'
        AND policyname IN (
          'listing_images_update_admin',
          'listing_images_update_catalog_manager'
        )
    ),
    'storage UPDATE policies remain absent (immutable objects)'
  );
END;
$$;

-- Seed photo paths remain valid under the new contract.
DO $$
BEGIN
  PERFORM pg_temp.assert_true(
    public.listing_has_valid_photo('33333333-3333-3333-3333-333333333301'),
    'seed machine listing has valid photo'
  );
  PERFORM pg_temp.assert_true(
    public.listing_has_valid_photo('44444444-4444-4444-4444-444444444401'),
    'seed rural listing has valid photo'
  );
  PERFORM pg_temp.assert_true(
    NOT public.listing_has_valid_photo('44444444-4444-4444-4444-444444444402'),
    'seed draft without photo is not valid'
  );
END;
$$;

-- ---------- M3: adversarial path / parser matrix ----------
DO $$
DECLARE
  lid uuid := 'a2000000-0000-0000-0000-000000000001';
  other uuid := 'a2000000-0000-0000-0000-000000000002';
  obj uuid := '00000000-0000-4000-8000-000000000001';
  r record;
  failures text := '';
BEGIN
  FOR r IN
    SELECT * FROM (
      VALUES
        -- label, path, expected path_is_valid, expected parser (NULL means IS NULL)
        ('valid_jpg',
          lid::text || '/' || obj::text || '.jpg', true, lid),
        ('valid_jpeg',
          lid::text || '/' || obj::text || '.jpeg', true, lid),
        ('valid_png',
          lid::text || '/' || obj::text || '.png', true, lid),
        ('valid_webp',
          lid::text || '/' || obj::text || '.webp', true, lid),
        ('uppercase_folder',
          upper(lid::text) || '/' || obj::text || '.webp', false, NULL::uuid),
        ('uppercase_object',
          lid::text || '/AAAAAAAA-AAAA-AAAA-AAAA-AAAAAAAAAAAA.webp', false, lid),
        ('gif',
          lid::text || '/' || obj::text || '.gif', false, lid),
        ('svg',
          lid::text || '/' || obj::text || '.svg', false, lid),
        ('nested',
          lid::text || '/extra/' || obj::text || '.webp', false, lid),
        ('dotdot',
          lid::text || '/../' || obj::text || '.webp', false, lid),
        ('double_slash',
          lid::text || '//' || obj::text || '.webp', false, lid),
        ('leading_slash',
          '/' || lid::text || '/' || obj::text || '.webp', false, NULL::uuid),
        ('listings_prefix',
          'listings/' || lid::text || '/' || obj::text || '.webp', false, NULL::uuid),
        ('other_listing_uuid',
          other::text || '/' || obj::text || '.webp', false, other),
        ('no_ext',
          lid::text || '/' || obj::text, false, lid),
        ('no_name',
          lid::text || '/', false, lid),
        ('query_string',
          lid::text || '/' || obj::text || '.webp?x=1', false, lid),
        ('hash_fragment',
          lid::text || '/' || obj::text || '.webp#frag', false, lid),
        ('encoded_slash',
          lid::text || '%2F' || obj::text || '.webp', false, NULL::uuid),
        ('space_prefix',
          ' ' || lid::text || '/' || obj::text || '.webp', false, NULL::uuid),
        ('empty',
          '', false, NULL::uuid),
        ('null_path',
          NULL, false, NULL::uuid),
        ('no_slash',
          'noslash.webp', false, NULL::uuid)
    ) AS t(label, path, expect_valid, expect_parsed)
  LOOP
    IF public.listing_photo_storage_path_is_valid(lid, r.path) IS DISTINCT FROM r.expect_valid THEN
      failures := failures || format(
        ' [%s path_is_valid got %s want %s]',
        r.label,
        public.listing_photo_storage_path_is_valid(lid, r.path),
        r.expect_valid
      );
    END IF;

    IF public.listing_images_object_listing_id(r.path) IS DISTINCT FROM r.expect_parsed THEN
      failures := failures || format(
        ' [%s parser got %s want %s]',
        r.label,
        public.listing_images_object_listing_id(r.path),
        r.expect_parsed
      );
    END IF;
  END LOOP;

  -- NULL listing_id is never valid regardless of path shape.
  IF public.listing_photo_storage_path_is_valid(
    NULL,
    lid::text || '/' || obj::text || '.webp'
  ) IS DISTINCT FROM false THEN
    failures := failures || ' [null_listing path_is_valid]';
  END IF;

  IF failures <> '' THEN
    RAISE EXCEPTION 'adversarial path matrix failures:%', failures;
  END IF;
END;
$$;

-- Path CHECK rejects cross-listing / free-form paths; accepts contract path.
DO $$
DECLARE
  listing_id uuid := '33333333-3333-3333-3333-333333333301';
BEGIN
  BEGIN
    INSERT INTO public.listing_photos (listing_id, storage_path, position, is_cover)
    VALUES (
      listing_id,
      'https://example.com/leak.webp',
      90,
      false
    );
    RAISE EXCEPTION 'expected public URL path to fail';
  EXCEPTION WHEN check_violation THEN NULL;
  END;

  BEGIN
    INSERT INTO public.listing_photos (listing_id, storage_path, position, is_cover)
    VALUES (
      listing_id,
      '44444444-4444-4444-4444-444444444401/00000000-0000-4000-8000-000000000099.webp',
      91,
      false
    );
    RAISE EXCEPTION 'expected cross-listing path to fail';
  EXCEPTION WHEN check_violation THEN NULL;
  END;

  BEGIN
    INSERT INTO public.listing_photos (listing_id, storage_path, position, is_cover)
    VALUES (
      listing_id,
      'listings/' || listing_id::text || '/00000000-0000-4000-8000-000000000098.webp',
      92,
      false
    );
    RAISE EXCEPTION 'expected listings/ prefix path to fail (contract is {listing_id}/...)';
  EXCEPTION WHEN check_violation THEN NULL;
  END;

  INSERT INTO public.listing_photos (id, listing_id, storage_path, position, is_cover, alt_text)
  VALUES (
    '55555555-5555-5555-5555-555555555599',
    listing_id,
    listing_id::text || '/00000000-0000-4000-8000-000000000099.webp',
    10,
    false,
    'phase41 path ok'
  );

  PERFORM pg_temp.assert_true(
    public.listing_photo_storage_path_is_valid(
      listing_id,
      listing_id::text || '/00000000-0000-4000-8000-000000000099.webp'
    ),
    'helper accepts contract path'
  );
END;
$$;

-- Cover uniqueness and position uniqueness still enforced.
DO $$
BEGIN
  BEGIN
    INSERT INTO public.listing_photos (listing_id, storage_path, position, is_cover)
    VALUES (
      '33333333-3333-3333-3333-333333333301',
      '33333333-3333-3333-3333-333333333301/00000000-0000-4000-8000-000000000088.webp',
      0,
      false
    );
    RAISE EXCEPTION 'expected duplicate position to fail';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;

  BEGIN
    INSERT INTO public.listing_photos (listing_id, storage_path, position, is_cover)
    VALUES (
      '33333333-3333-3333-3333-333333333301',
      '33333333-3333-3333-3333-333333333301/00000000-0000-4000-8000-000000000087.webp',
      11,
      true
    );
    RAISE EXCEPTION 'expected second cover to fail';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;
END;
$$;

-- Phase 4.1 originally deferred photo_required; Phase 4.6 activates it.
-- Draft seed without photos must now include photo_required.
DO $$
DECLARE
  errors text[];
BEGIN
  errors := public.listing_publish_validation_errors('44444444-4444-4444-4444-444444444402');
  PERFORM pg_temp.assert_true(
    'photo_required' = ANY (errors),
    'publish validation emits photo_required when draft has no photos (Phase 4.6)'
  );
END;
$$;

-- Role fixtures (profiles only; no Auth users).
SET session_replication_role = replica;
INSERT INTO public.profiles (id, role) VALUES
  ('a1000000-0000-0000-0000-000000000001', 'admin'),
  ('a1000000-0000-0000-0000-000000000002', 'editor'),
  ('a1000000-0000-0000-0000-000000000003', 'user')
ON CONFLICT (id) DO UPDATE SET role = EXCLUDED.role;
SET session_replication_role = DEFAULT;

-- Draft + published listings for Storage SELECT / INSERT path tests.
INSERT INTO public.listings (
  id, listing_type, title, slug, description, city, state, publication_status, version
) VALUES
  (
    'a2000000-0000-0000-0000-000000000001',
    'machine',
    'Phase 4.1 media draft',
    'phase41-media-draft',
    'Draft for storage policy tests',
    'Teresina',
    'PI',
    'draft',
    1
  ),
  (
    'a2000000-0000-0000-0000-000000000002',
    'machine',
    'Phase 4.1 media published',
    'phase41-media-published',
    'Published for storage SELECT tests',
    'Teresina',
    'PI',
    'published',
    1
  )
ON CONFLICT (id) DO UPDATE
SET publication_status = EXCLUDED.publication_status,
    title = EXCLUDED.title,
    slug = EXCLUDED.slug;

-- ---------- M1 fixtures: storage objects (inserted as postgres / bypass RLS) ----------
INSERT INTO storage.buckets (id, name, public)
VALUES ('phase41-other-bucket', 'phase41-other-bucket', false)
ON CONFLICT (id) DO NOTHING;

INSERT INTO storage.objects (bucket_id, name) VALUES
  (
    'listing-images',
    'a2000000-0000-0000-0000-000000000001/00000000-0000-4000-8000-000000000030.webp'
  ),
  (
    'listing-images',
    'a2000000-0000-0000-0000-000000000002/00000000-0000-4000-8000-000000000031.webp'
  ),
  (
    'listing-images',
    'not-a-uuid-folder/00000000-0000-4000-8000-000000000032.webp'
  ),
  (
    'listing-images',
    'ffffffff-ffff-ffff-ffff-ffffffffffff/00000000-0000-4000-8000-000000000033.webp'
  ),
  (
    'phase41-other-bucket',
    'a2000000-0000-0000-0000-000000000002/00000000-0000-4000-8000-000000000031.webp'
  )
ON CONFLICT (bucket_id, name) DO NOTHING;

-- ---------- M1: functional SELECT for draft / published / malformed ----------
-- Draft object: anon NO, common user NO, editor YES, admin YES.
BEGIN;
SET LOCAL ROLE anon;
SELECT set_config('request.jwt.claim.sub', '', true);
DO $$
BEGIN
  -- Must not throw on invalid folder rows present in the bucket.
  PERFORM pg_temp.assert_true(
    NOT EXISTS (
      SELECT 1 FROM storage.objects
      WHERE bucket_id = 'listing-images'
        AND name = 'a2000000-0000-0000-0000-000000000001/00000000-0000-4000-8000-000000000030.webp'
    ),
    'anon must not SELECT draft listing media'
  );
  PERFORM pg_temp.assert_true(
    EXISTS (
      SELECT 1 FROM storage.objects
      WHERE bucket_id = 'listing-images'
        AND name = 'a2000000-0000-0000-0000-000000000002/00000000-0000-4000-8000-000000000031.webp'
    ),
    'anon may SELECT published listing media'
  );
  PERFORM pg_temp.assert_true(
    NOT EXISTS (
      SELECT 1 FROM storage.objects
      WHERE bucket_id = 'listing-images'
        AND name = 'not-a-uuid-folder/00000000-0000-4000-8000-000000000032.webp'
    ),
    'anon must not see invalid-folder objects (no cast error)'
  );
  PERFORM pg_temp.assert_true(
    NOT EXISTS (
      SELECT 1 FROM storage.objects
      WHERE bucket_id = 'listing-images'
        AND name = 'ffffffff-ffff-ffff-ffff-ffffffffffff/00000000-0000-4000-8000-000000000033.webp'
    ),
    'anon must not see UUID-shaped nonexistent listing folder as published'
  );
  PERFORM pg_temp.assert_true(
    NOT EXISTS (
      SELECT 1 FROM storage.objects
      WHERE bucket_id = 'phase41-other-bucket'
        AND name = 'a2000000-0000-0000-0000-000000000002/00000000-0000-4000-8000-000000000031.webp'
    ),
    'anon must not see other-bucket object via listing-images policy'
  );
END;
$$;
RESET ROLE;
ROLLBACK;

BEGIN;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'a1000000-0000-0000-0000-000000000003', true);
DO $$
BEGIN
  PERFORM pg_temp.assert_true(NOT public.can_manage_catalog(), 'user is not catalog manager');
  PERFORM pg_temp.assert_true(
    NOT EXISTS (
      SELECT 1 FROM storage.objects
      WHERE bucket_id = 'listing-images'
        AND name = 'a2000000-0000-0000-0000-000000000001/00000000-0000-4000-8000-000000000030.webp'
    ),
    'common user must not SELECT draft listing media'
  );
  PERFORM pg_temp.assert_true(
    EXISTS (
      SELECT 1 FROM storage.objects
      WHERE bucket_id = 'listing-images'
        AND name = 'a2000000-0000-0000-0000-000000000002/00000000-0000-4000-8000-000000000031.webp'
    ),
    'common user may SELECT published listing media (same public rule)'
  );
  PERFORM pg_temp.assert_true(
    NOT EXISTS (
      SELECT 1 FROM storage.objects
      WHERE bucket_id = 'listing-images'
        AND name LIKE 'not-a-uuid-folder/%'
    ),
    'common user must not see invalid-folder objects'
  );
END;
$$;
RESET ROLE;
ROLLBACK;

BEGIN;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'a1000000-0000-0000-0000-000000000002', true);
DO $$
BEGIN
  PERFORM pg_temp.assert_true(public.can_manage_catalog(), 'editor can manage catalog');
  PERFORM pg_temp.assert_true(
    EXISTS (
      SELECT 1 FROM storage.objects
      WHERE bucket_id = 'listing-images'
        AND name = 'a2000000-0000-0000-0000-000000000001/00000000-0000-4000-8000-000000000030.webp'
    ),
    'editor may SELECT draft listing media'
  );
  PERFORM pg_temp.assert_true(
    EXISTS (
      SELECT 1 FROM storage.objects
      WHERE bucket_id = 'listing-images'
        AND name = 'a2000000-0000-0000-0000-000000000002/00000000-0000-4000-8000-000000000031.webp'
    ),
    'editor may SELECT published listing media'
  );
END;
$$;
RESET ROLE;
ROLLBACK;

BEGIN;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'a1000000-0000-0000-0000-000000000001', true);
DO $$
BEGIN
  PERFORM pg_temp.assert_true(public.can_manage_catalog(), 'admin can manage catalog');
  PERFORM pg_temp.assert_true(
    EXISTS (
      SELECT 1 FROM storage.objects
      WHERE bucket_id = 'listing-images'
        AND name = 'a2000000-0000-0000-0000-000000000001/00000000-0000-4000-8000-000000000030.webp'
    ),
    'admin may SELECT draft listing media'
  );
  PERFORM pg_temp.assert_true(
    EXISTS (
      SELECT 1 FROM storage.objects
      WHERE bucket_id = 'listing-images'
        AND name = 'a2000000-0000-0000-0000-000000000002/00000000-0000-4000-8000-000000000031.webp'
    ),
    'admin may SELECT published listing media'
  );
END;
$$;
RESET ROLE;
ROLLBACK;

-- ---------- Auth: anonymous / user denied; editor / admin allowed ----------
-- B3: only insufficient_privilege (42501) counts as auth denial success.
BEGIN;
SET LOCAL ROLE anon;
SELECT set_config('request.jwt.claim.sub', '', true);
DO $$
BEGIN
  BEGIN
    INSERT INTO public.listing_photos (listing_id, storage_path, position)
    VALUES (
      'a2000000-0000-0000-0000-000000000001',
      'a2000000-0000-0000-0000-000000000001/00000000-0000-4000-8000-000000000001.webp',
      0
    );
    RAISE EXCEPTION 'anon must not insert listing_photos';
  EXCEPTION
    WHEN insufficient_privilege THEN NULL;
    WHEN check_violation THEN
      RAISE EXCEPTION 'anon listing_photos denial must be auth/RLS (42501), got check_violation';
    WHEN foreign_key_violation THEN
      RAISE EXCEPTION 'anon listing_photos denial must be auth/RLS (42501), got foreign_key_violation';
    WHEN unique_violation THEN
      RAISE EXCEPTION 'anon listing_photos denial must be auth/RLS (42501), got unique_violation';
    WHEN syntax_error THEN
      RAISE EXCEPTION 'anon listing_photos denial must be auth/RLS (42501), got syntax_error';
    WHEN OTHERS THEN
      RAISE EXCEPTION
        'anon listing_photos denial must be auth/RLS (42501), got % (%)',
        SQLSTATE, SQLERRM;
  END;

  BEGIN
    INSERT INTO storage.objects (bucket_id, name)
    VALUES (
      'listing-images',
      'a2000000-0000-0000-0000-000000000001/00000000-0000-4000-8000-000000000001.webp'
    );
    RAISE EXCEPTION 'anon must not insert storage.objects';
  EXCEPTION
    WHEN insufficient_privilege THEN NULL;
    WHEN check_violation THEN
      RAISE EXCEPTION 'anon storage insert denial must be auth/RLS (42501), got check_violation';
    WHEN OTHERS THEN
      RAISE EXCEPTION
        'anon storage insert denial must be auth/RLS (42501), got % (%)',
        SQLSTATE, SQLERRM;
  END;
END;
$$;
RESET ROLE;
ROLLBACK;

BEGIN;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'a1000000-0000-0000-0000-000000000003', true);
DO $$
BEGIN
  PERFORM pg_temp.assert_true(NOT public.can_manage_catalog(), 'user is not catalog manager');

  BEGIN
    INSERT INTO public.listing_photos (listing_id, storage_path, position)
    VALUES (
      'a2000000-0000-0000-0000-000000000001',
      'a2000000-0000-0000-0000-000000000001/00000000-0000-4000-8000-000000000002.webp',
      0
    );
    RAISE EXCEPTION 'user must not insert listing_photos';
  EXCEPTION
    WHEN insufficient_privilege THEN NULL;
    WHEN OTHERS THEN
      RAISE EXCEPTION
        'user listing_photos denial must be auth/RLS (42501), got % (%)',
        SQLSTATE, SQLERRM;
  END;

  BEGIN
    INSERT INTO storage.objects (bucket_id, name)
    VALUES (
      'listing-images',
      'a2000000-0000-0000-0000-000000000001/00000000-0000-4000-8000-000000000002.webp'
    );
    RAISE EXCEPTION 'user must not insert storage.objects';
  EXCEPTION
    WHEN insufficient_privilege THEN NULL;
    WHEN OTHERS THEN
      RAISE EXCEPTION
        'user storage insert denial must be auth/RLS (42501), got % (%)',
        SQLSTATE, SQLERRM;
  END;
END;
$$;
RESET ROLE;
ROLLBACK;

-- Editor: metadata + Storage insert in own listing folder; deny wrong bucket / bad path / overwrite update.
BEGIN;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'a1000000-0000-0000-0000-000000000002', true);
DO $$
DECLARE
  object_name text :=
    'a2000000-0000-0000-0000-000000000001/00000000-0000-4000-8000-000000000010.webp';
BEGIN
  PERFORM pg_temp.assert_true(public.can_manage_catalog(), 'editor can manage catalog');

  INSERT INTO public.listing_photos (listing_id, storage_path, position, is_cover, alt_text)
  VALUES (
    'a2000000-0000-0000-0000-000000000001',
    object_name,
    0,
    true,
    'editor photo'
  );

  INSERT INTO storage.objects (bucket_id, name)
  VALUES ('listing-images', object_name);

  BEGIN
    INSERT INTO storage.objects (bucket_id, name)
    VALUES (
      'listing-images',
      'not-a-uuid/00000000-0000-4000-8000-000000000011.webp'
    );
    RAISE EXCEPTION 'malformed folder must be denied';
  EXCEPTION
    WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    INSERT INTO storage.objects (bucket_id, name)
    VALUES (
      'listing-images',
      'ffffffff-ffff-ffff-ffff-ffffffffffff/00000000-0000-4000-8000-000000000012.webp'
    );
    RAISE EXCEPTION 'nonexistent listing folder must be denied';
  EXCEPTION
    WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    INSERT INTO storage.objects (bucket_id, name)
    VALUES (
      'listing-images',
      'a2000000-0000-0000-0000-000000000001/../escape.webp'
    );
    RAISE EXCEPTION 'path traversal style name must be denied';
  EXCEPTION
    WHEN insufficient_privilege THEN NULL;
  END;

  -- No UPDATE policy: attempts must fail.
  BEGIN
    UPDATE storage.objects
    SET metadata = '{"x":1}'::jsonb
    WHERE bucket_id = 'listing-images' AND name = object_name;
    IF FOUND THEN
      RAISE EXCEPTION 'storage UPDATE must remain denied';
    END IF;
  EXCEPTION
    WHEN insufficient_privilege THEN NULL;
  END;

  -- Direct SQL DELETE is blocked by storage.protect_delete(); the DELETE
  -- policy is asserted via pg_policies above and exercised by the Storage API
  -- in Phase 4.3 compensation tests. Cleanup is the surrounding ROLLBACK.
  PERFORM pg_temp.assert_true(
    EXISTS (
      SELECT 1 FROM storage.objects
      WHERE bucket_id = 'listing-images' AND name = object_name
    ),
    'editor storage insert under listing namespace succeeded'
  );
END;
$$;
RESET ROLE;
ROLLBACK;

-- Admin can insert Storage object under existing listing folder.
BEGIN;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'a1000000-0000-0000-0000-000000000001', true);
DO $$
DECLARE
  object_name text :=
    'a2000000-0000-0000-0000-000000000001/00000000-0000-4000-8000-000000000020.webp';
BEGIN
  PERFORM pg_temp.assert_true(public.can_manage_catalog(), 'admin can manage catalog');

  INSERT INTO storage.objects (bucket_id, name)
  VALUES ('listing-images', object_name);

  PERFORM pg_temp.assert_true(
    EXISTS (
      SELECT 1 FROM storage.objects
      WHERE bucket_id = 'listing-images' AND name = object_name
    ),
    'admin storage insert succeeded'
  );
END;
$$;
RESET ROLE;
ROLLBACK;

-- Safe listing id parser never throws on garbage.
DO $$
BEGIN
  PERFORM pg_temp.assert_true(
    public.listing_images_object_listing_id('not-uuid/file.webp') IS NULL,
    'malformed folder yields NULL'
  );
  PERFORM pg_temp.assert_true(
    public.listing_images_object_listing_id(
      'a2000000-0000-0000-0000-000000000001/00000000-0000-4000-8000-000000000020.webp'
    ) = 'a2000000-0000-0000-0000-000000000001'::uuid,
    'valid folder parses to listing id'
  );
END;
$$;

-- ---------- M4: explicit fixture teardown + absence asserts ----------
BEGIN;
SELECT set_config('storage.allow_delete_query', 'true', true);
DELETE FROM storage.objects
WHERE bucket_id IN ('listing-images', 'phase41-other-bucket')
  AND (
    name LIKE 'a2000000-0000-0000-0000-000000000001/%'
    OR name LIKE 'a2000000-0000-0000-0000-000000000002/%'
    OR name LIKE 'not-a-uuid-folder/%'
    OR name LIKE 'ffffffff-ffff-ffff-ffff-ffffffffffff/%'
  );
DELETE FROM storage.buckets WHERE id = 'phase41-other-bucket';
COMMIT;

DELETE FROM public.listing_photos
WHERE id = '55555555-5555-5555-5555-555555555599'
   OR listing_id IN (
     'a2000000-0000-0000-0000-000000000001',
     'a2000000-0000-0000-0000-000000000002'
   );
DELETE FROM public.listings
WHERE id IN (
  'a2000000-0000-0000-0000-000000000001',
  'a2000000-0000-0000-0000-000000000002'
);
DELETE FROM public.profiles
WHERE id IN (
  'a1000000-0000-0000-0000-000000000001',
  'a1000000-0000-0000-0000-000000000002',
  'a1000000-0000-0000-0000-000000000003'
);

DO $$
BEGIN
  PERFORM pg_temp.assert_true(
    NOT EXISTS (
      SELECT 1 FROM storage.objects
      WHERE bucket_id IN ('listing-images', 'phase41-other-bucket')
        AND (
          name LIKE 'a2000000-0000-0000-0000-000000000001/%'
          OR name LIKE 'a2000000-0000-0000-0000-000000000002/%'
          OR name LIKE 'not-a-uuid-folder/%'
          OR name LIKE 'ffffffff-ffff-ffff-ffff-ffffffffffff/%'
        )
    ),
    'suite storage objects removed'
  );
  PERFORM pg_temp.assert_true(
    NOT EXISTS (SELECT 1 FROM storage.buckets WHERE id = 'phase41-other-bucket'),
    'suite other bucket removed'
  );
  PERFORM pg_temp.assert_true(
    NOT EXISTS (
      SELECT 1 FROM public.listing_photos
      WHERE id = '55555555-5555-5555-5555-555555555599'
         OR listing_id IN (
           'a2000000-0000-0000-0000-000000000001',
           'a2000000-0000-0000-0000-000000000002'
         )
    ),
    'suite listing_photos removed'
  );
  PERFORM pg_temp.assert_true(
    NOT EXISTS (
      SELECT 1 FROM public.listings
      WHERE id IN (
        'a2000000-0000-0000-0000-000000000001',
        'a2000000-0000-0000-0000-000000000002'
      )
    ),
    'suite listings removed'
  );
  PERFORM pg_temp.assert_true(
    NOT EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id IN (
        'a1000000-0000-0000-0000-000000000001',
        'a1000000-0000-0000-0000-000000000002',
        'a1000000-0000-0000-0000-000000000003'
      )
    ),
    'suite profiles removed'
  );
END;
$$;

SELECT 'block4_phase41_media_invariants_tests: OK' AS result;
