-- Block 7: admin_set_profile_role + last-admin guard (local transaction).
-- Ephemeral profiles bypass auth.users FK via session_replication_role = replica.
-- Run: npm run test:db-users

BEGIN;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'profiles'
      AND column_name = 'email'
  ) THEN
    RAISE EXCEPTION 'profiles.email missing — apply 20260726200000_admin_user_management.sql';
  END IF;

  IF to_regprocedure('public.admin_set_profile_role(uuid, public.user_role)') IS NULL THEN
    RAISE EXCEPTION 'admin_set_profile_role missing — apply Block 7 migration';
  END IF;
END;
$$;

-- Park real admins so last-admin math is deterministic inside this transaction.
SET LOCAL session_replication_role = replica;
UPDATE public.profiles
SET role = 'user'
WHERE role = 'admin';

INSERT INTO public.profiles (id, role, email) VALUES
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1', 'admin', 'b7-admin-a@example.local'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa2', 'admin', 'b7-admin-b@example.local'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1', 'editor', 'b7-editor@example.local')
ON CONFLICT (id) DO UPDATE
  SET role = EXCLUDED.role, email = EXCLUDED.email;
SET LOCAL session_replication_role = origin;

-- Editor cannot change roles
SET LOCAL session_replication_role = replica;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1', true);
DO $$
DECLARE
  result jsonb;
BEGIN
  result := public.admin_set_profile_role(
    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1',
    'user'
  );
  IF COALESCE((result->>'ok')::boolean, false) THEN
    RAISE EXCEPTION 'editor must not change roles: %', result;
  END IF;
  IF result->>'code' IS DISTINCT FROM 'FORBIDDEN' THEN
    RAISE EXCEPTION 'expected FORBIDDEN for editor, got %', result;
  END IF;
END;
$$;
RESET ROLE;
SET LOCAL session_replication_role = origin;

-- Sole admin cannot demote self
SET LOCAL session_replication_role = replica;
UPDATE public.profiles
SET role = 'user'
WHERE id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa2';
SET LOCAL session_replication_role = origin;

SET LOCAL session_replication_role = replica;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1', true);
DO $$
DECLARE
  result jsonb;
BEGIN
  result := public.admin_set_profile_role(
    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1',
    'editor'
  );
  IF COALESCE((result->>'ok')::boolean, false) THEN
    RAISE EXCEPTION 'last admin demotion must fail: %', result;
  END IF;
  IF result->>'code' IS DISTINCT FROM 'LAST_ADMIN' THEN
    RAISE EXCEPTION 'expected LAST_ADMIN, got %', result;
  END IF;
END;
$$;
RESET ROLE;
SET LOCAL session_replication_role = origin;

SET LOCAL session_replication_role = replica;
UPDATE public.profiles
SET role = 'admin'
WHERE id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa2';
SET LOCAL session_replication_role = origin;

SET LOCAL session_replication_role = replica;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1', true);
DO $$
DECLARE
  result jsonb;
BEGIN
  result := public.admin_set_profile_role(
    'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa2',
    'editor'
  );
  IF NOT COALESCE((result->>'ok')::boolean, false) THEN
    RAISE EXCEPTION 'demoting non-last admin should succeed: %', result;
  END IF;

  IF (
    SELECT role FROM public.profiles
    WHERE id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa2'
  ) IS DISTINCT FROM 'editor'::public.user_role THEN
    RAISE EXCEPTION 'admin_b role not updated';
  END IF;

  result := public.admin_set_profile_role(
    'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1',
    'admin'
  );
  IF NOT COALESCE((result->>'ok')::boolean, false) THEN
    RAISE EXCEPTION 'promote editor failed: %', result;
  END IF;
END;
$$;

SELECT set_config('request.jwt.claim.sub', '', true);
RESET ROLE;
SET LOCAL session_replication_role = origin;

ROLLBACK;
