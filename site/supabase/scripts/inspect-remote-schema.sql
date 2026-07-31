-- Schema inspection for piaui-catalogo-dev (Parte 0B.4)
-- Run in SQL Editor or: npx supabase db query -f supabase/scripts/inspect-remote-schema.sql
-- Safe: no secrets; read-only SELECTs.

-- 1) Tables
SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
ORDER BY 1;

-- 2) Enums
SELECT t.typname AS enum_name,
       string_agg(e.enumlabel, ', ' ORDER BY e.enumsortorder) AS labels
FROM pg_type t
JOIN pg_namespace n ON n.oid = t.typnamespace
JOIN pg_enum e ON e.enumtypid = t.oid
WHERE n.nspname = 'public' AND t.typtype = 'e'
GROUP BY t.typname
ORDER BY 1;

-- 3) RLS enabled
SELECT c.relname AS table_name, c.relrowsecurity AS rls_enabled
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relkind = 'r'
ORDER BY 1;

-- 4) Policies
SELECT tablename, policyname, cmd, roles
FROM pg_policies
WHERE schemaname = 'public'
ORDER BY 1, 2;

-- 5) Admin helpers
SELECT p.proname,
       p.prosecdef AS security_definer,
       pg_get_function_identity_arguments(p.oid) AS args
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
  AND p.proname IN ('is_admin', 'is_published_listing', 'handle_new_user')
ORDER BY 1;

-- 6) Storage bucket
SELECT id, name, public, file_size_limit, allowed_mime_types
FROM storage.buckets
WHERE id = 'listing-images';

-- 7) Storage policies on objects
SELECT policyname, cmd
FROM pg_policies
WHERE schemaname = 'storage' AND tablename = 'objects'
ORDER BY 1;

-- 8) Empty-data check (pre-seed)
SELECT 'profiles' AS t, count(*)::int AS n FROM public.profiles
UNION ALL SELECT 'categories', count(*)::int FROM public.categories
UNION ALL SELECT 'brands', count(*)::int FROM public.brands
UNION ALL SELECT 'listings', count(*)::int FROM public.listings
UNION ALL SELECT 'listing_photos', count(*)::int FROM public.listing_photos;
