-- HOTFIX: unblock /admin on remote DB that only has is_admin().
-- Run in TWO separate executions in Supabase SQL Editor (enum commit first).

-- ========== RUN 1 (só isto, depois Run) ==========
ALTER TYPE public.user_role ADD VALUE IF NOT EXISTS 'editor' AFTER 'admin';

-- ========== RUN 2 (depois do Run 1 ter sucesso) ==========
CREATE OR REPLACE FUNCTION public.is_editor()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = auth.uid()
      AND p.role = 'editor'::public.user_role
  );
$$;

CREATE OR REPLACE FUNCTION public.can_manage_catalog()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = auth.uid()
      AND p.role IN ('admin'::public.user_role, 'editor'::public.user_role)
  );
$$;

CREATE OR REPLACE FUNCTION public.can_manage_users()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = auth.uid()
      AND p.role = 'admin'::public.user_role
  );
$$;

REVOKE ALL ON FUNCTION public.is_editor() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.can_manage_catalog() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.can_manage_users() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_editor() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.can_manage_catalog() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.can_manage_users() TO anon, authenticated;

-- Sanity check (should list all 3):
SELECT proname
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
  AND proname IN ('is_admin', 'can_manage_catalog', 'can_manage_users', 'is_editor')
ORDER BY proname;
