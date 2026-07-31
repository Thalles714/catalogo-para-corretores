-- Part 5.2 / Block 2 executable LOCAL-only schema and RLS assertions.
-- Run with:
--   npx supabase db query --local --file supabase/tests/block2_rls_policy_tests.sql
--
-- All data mutations are rolled back. The three profiles below deliberately
-- bypass the auth.users foreign key only inside this test transaction, so no
-- local Auth users or persistent roles are created.

BEGIN;

-- Schema invariants (Modelo A ? independent banners; no listing_id).
DO $$
BEGIN
  BEGIN
    INSERT INTO public.home_hero_slots (slot, title, is_active)
    VALUES (3, 'invalid', false);
    RAISE EXCEPTION 'expected invalid hero slot to fail';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
END;
$$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'home_hero_slots'
      AND column_name IN ('listing_id', 'image_id')
  ) THEN
    RAISE EXCEPTION 'home_hero_slots must not expose listing_id/image_id after Modelo A';
  END IF;
END;
$$;

INSERT INTO public.home_hero_slots (slot, is_active, layout, title)
VALUES (1, true, 'left_content', 'Banner RLS slot 1')
ON CONFLICT (slot) DO UPDATE SET
  is_active = true,
  layout = 'left_content',
  title = 'Banner RLS slot 1';

DO $$
DECLARE
  before_version integer;
  changed_version integer;
  no_op_version integer;
BEGIN
  SELECT version INTO before_version
  FROM public.listings
  WHERE id = '33333333-3333-3333-3333-333333333301';

  UPDATE public.listings
  SET title = title || ' (Block 2 SQL test)'
  WHERE id = '33333333-3333-3333-3333-333333333301'
  RETURNING version INTO changed_version;

  UPDATE public.listings
  SET title = title
  WHERE id = '33333333-3333-3333-3333-333333333301'
  RETURNING version INTO no_op_version;

  IF changed_version <> before_version + 1 OR no_op_version <> changed_version THEN
    RAISE EXCEPTION 'listing version invariant failed: before %, changed %, no-op %',
      before_version, changed_version, no_op_version;
  END IF;
END;
$$;

-- Phase 4.6 media gate: publish requires a valid photo row (path contract).
INSERT INTO public.listing_photos (id, listing_id, storage_path, position, is_cover, alt_text)
VALUES (
  '55555555-5555-5555-5555-5555555555b2',
  '44444444-4444-4444-4444-444444444402',
  '44444444-4444-4444-4444-444444444402/00000000-0000-4000-8000-0000000000b2.webp',
  0,
  true,
  'Block2 fixture cover'
)
ON CONFLICT (storage_path) DO NOTHING;

UPDATE public.listings
SET publication_status = 'published'
WHERE id = '44444444-4444-4444-4444-444444444402';

DELETE FROM public.home_hero_slots;

-- Install ephemeral role fixtures without creating persistent Auth users.
SET LOCAL session_replication_role = replica;
INSERT INTO public.profiles (id, role) VALUES
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1', 'admin'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb2', 'editor'),
  ('cccccccc-cccc-cccc-cccc-ccccccccccc3', 'user');
SET LOCAL session_replication_role = origin;

-- Regular authenticated user cannot write catalog or roles, and cannot read logs.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'cccccccc-cccc-cccc-cccc-ccccccccccc3', true);
DO $$
DECLARE
  affected_rows integer;
BEGIN
  IF public.can_manage_catalog() OR public.can_manage_users() THEN
    RAISE EXCEPTION 'user role received catalog or user-management access';
  END IF;

  BEGIN
    INSERT INTO public.listings (listing_type, title, slug, description)
    VALUES ('machine', 'Denied', 'block2-user-denied', 'Denied');
    RAISE EXCEPTION 'expected user catalog insert to fail';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    UPDATE public.profiles
    SET role = 'admin'
    WHERE id = 'cccccccc-cccc-cccc-cccc-ccccccccccc3';
    RAISE EXCEPTION 'user role changed its own profile role';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  IF EXISTS (SELECT 1 FROM public.admin_activity_log) THEN
    RAISE EXCEPTION 'user role could read admin activity history';
  END IF;
END;
$$;

RESET ROLE;

-- Editors may manage catalog but not hard-delete, global contact, or hero slots.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb2', true);
DO $$
DECLARE
  editor_listing uuid;
  affected_rows integer;
BEGIN
  IF NOT public.is_editor() OR NOT public.can_manage_catalog() OR public.can_manage_users() THEN
    RAISE EXCEPTION 'editor permission helpers returned an invalid matrix';
  END IF;

  INSERT INTO public.listings (listing_type, title, slug, description)
  VALUES ('machine', 'Editor draft', 'block2-editor-draft', 'Draft')
  RETURNING id INTO editor_listing;

  BEGIN
    DELETE FROM public.listings WHERE id = editor_listing;
    GET DIAGNOSTICS affected_rows = ROW_COUNT;
    IF affected_rows <> 0 THEN
      RAISE EXCEPTION 'editor role hard-deleted a listing';
    END IF;
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  UPDATE public.contact_settings SET whatsapp_digits = '5500000000000';
  GET DIAGNOSTICS affected_rows = ROW_COUNT;
  IF affected_rows <> 0 THEN
    RAISE EXCEPTION 'editor role updated global contact settings';
  END IF;

  BEGIN
    INSERT INTO public.home_hero_slots (slot, is_active, layout, title)
    VALUES (2, true, 'right_content', 'Editor should not write');
    RAISE EXCEPTION 'expected editor hero write to fail';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END;
$$;

RESET ROLE;

-- Admin can update global contact and invoke the constrained append-only RPC,
-- but cannot insert directly into the activity table.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1', true);
DO $$
DECLARE
  activity_id bigint;
BEGIN
  IF NOT public.can_manage_catalog() OR NOT public.can_manage_users() THEN
    RAISE EXCEPTION 'admin permission helpers returned an invalid matrix';
  END IF;

  UPDATE public.contact_settings SET whatsapp_digits = '5500000000000';
  activity_id := public.record_admin_activity(
    'contact_settings_updated',
    'contact_settings',
    NULL,
    '{"source":"block2-local-test"}'::jsonb
  );
  IF activity_id IS NULL THEN
    RAISE EXCEPTION 'activity RPC did not return an id';
  END IF;

  BEGIN
    INSERT INTO public.admin_activity_log (action, entity_type)
    VALUES ('contact_settings_updated', 'contact_settings');
    RAISE EXCEPTION 'expected direct activity insert to fail';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END;
$$;

RESET ROLE;
SELECT set_config('request.jwt.claim.sub', '', true);

-- Modelo A: public may read banner rows (incomplete ? app placeholder). Catalog archive must not hide slots.
INSERT INTO public.home_hero_slots (slot, is_active, layout, title)
VALUES (1, true, 'left_content', 'Banner p?blico')
ON CONFLICT (slot) DO UPDATE SET
  is_active = true,
  layout = 'left_content',
  title = 'Banner p?blico';

SET LOCAL ROLE anon;
DO $$
BEGIN
  IF (SELECT count(*) FROM public.home_hero_slots WHERE slot = 1) <> 1 THEN
    RAISE EXCEPTION 'public hero visibility did not include banner slot';
  END IF;
END;
$$;
RESET ROLE;

UPDATE public.listings
SET publication_status = 'archived'
WHERE id = '33333333-3333-3333-3333-333333333301';

SET LOCAL ROLE anon;
DO $$
BEGIN
  IF (SELECT count(*) FROM public.home_hero_slots WHERE slot = 1) <> 1 THEN
    RAISE EXCEPTION 'archiving a listing must not hide independent banner slots';
  END IF;
  IF (SELECT title FROM public.home_hero_slots WHERE slot = 1) IS DISTINCT FROM 'Banner p?blico' THEN
    RAISE EXCEPTION 'banner title mutated when listing was archived';
  END IF;
END;
$$;
RESET ROLE;

ROLLBACK;
