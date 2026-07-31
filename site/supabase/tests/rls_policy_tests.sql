-- RLS / authorization smoke tests (manual).
-- Status: NOT EXECUTED in Part 0B.2 on this workstation (no Docker / local Supabase).
--
-- How to run later:
--   1) npx supabase start   (requires Docker)
--   2) npx supabase db reset
--   3) Create users in Auth (or via admin API) and promote one admin:
--        UPDATE public.profiles SET role = 'admin' WHERE id = '<admin-uuid>';
--   4) Open SQL editor / psql as postgres and follow sections below,
--      replacing UUIDs and using set_config for JWT claims as documented by Supabase.
--
-- Expected outcomes are documented as comments. Do not mark this file as passed
-- without real execution evidence.

-- ========== Setup helpers (run as superuser / service role) ==========
-- CREATE two auth users outside this script if needed:
--   common_user_id  = ...
--   admin_user_id   = ...
-- Then:
--   UPDATE profiles SET role = 'user'  WHERE id = common_user_id;
--   UPDATE profiles SET role = 'admin' WHERE id = admin_user_id;

-- ========== 1) Anonymous writes must fail ==========
-- SET ROLE anon;
-- SET request.jwt.claim.sub = '';
-- INSERT INTO listings (listing_type, title, slug, description)
--   VALUES ('machine', 'hack', 'hack-anon', 'x');  -- EXPECT: fail / RLS
-- RESET ROLE;

-- ========== 2) Authenticated non-admin writes must fail ==========
-- SET ROLE authenticated;
-- SELECT set_config('request.jwt.claim.sub', '<common_user_id>', true);
-- INSERT INTO listings (listing_type, title, slug, description)
--   VALUES ('machine', 'hack', 'hack-user', 'x');  -- EXPECT: fail
-- UPDATE categories SET name = 'x' WHERE slug LIKE 'demo-%'; -- EXPECT: fail
-- RESET ROLE;

-- ========== 3) Admin writes succeed ==========
-- SET ROLE authenticated;
-- SELECT set_config('request.jwt.claim.sub', '<admin_user_id>', true);
-- SELECT public.is_admin(); -- EXPECT: true
-- INSERT ... / UPDATE ... / DELETE ... -- EXPECT: success on catalog tables
-- RESET ROLE;

-- ========== 4) Public read published ==========
-- SET ROLE anon;
-- SELECT count(*) FROM listings WHERE slug = 'demo-trator-ficticio-110cv'; -- EXPECT: 1
-- SELECT count(*) FROM listings WHERE commercial_status = 'sold' AND publication_status = 'published';
--   -- detail allowed by RLS; catalog app filters sold out in queries
-- RESET ROLE;

-- ========== 5) Draft / archived blocked for anon ==========
-- SET ROLE anon;
-- SELECT count(*) FROM listings WHERE slug = 'demo-sitio-rascunho-ficticio'; -- EXPECT: 0
-- RESET ROLE;

-- ========== 6) Details + photos follow publication ==========
-- SET ROLE anon;
-- SELECT count(*) FROM machine_details md
--   JOIN listings l ON l.id = md.listing_id
--  WHERE l.slug = 'demo-trator-ficticio-110cv'; -- EXPECT: 1
-- SELECT count(*) FROM rural_property_details rpd
--   JOIN listings l ON l.id = rpd.listing_id
--  WHERE l.slug = 'demo-sitio-rascunho-ficticio'; -- EXPECT: 0
-- RESET ROLE;

-- ========== 7) Categories / brands ==========
-- SET ROLE anon;
-- SELECT count(*) FROM categories WHERE is_active; -- EXPECT: > 0
-- SET ROLE authenticated;
-- SELECT set_config('request.jwt.claim.sub', '<common_user_id>', true);
-- DELETE FROM brands WHERE slug LIKE 'demo-%'; -- EXPECT: fail
-- RESET ROLE;

-- ========== 8) Storage ==========
-- As anon: INSERT into storage.objects bucket listing-images -- EXPECT: fail
-- As common user: same -- EXPECT: fail
-- As admin: INSERT/DELETE allowed -- EXPECT: success
-- As anon: SELECT object under draft listing folder -- EXPECT: fail
-- As anon: SELECT object under published listing folder -- EXPECT: success (after object exists)

-- Checklist (fill after real run):
-- [ ] anon insert/update/delete listings — NOT EXECUTED
-- [ ] authenticated non-admin writes — NOT EXECUTED
-- [ ] admin writes — NOT EXECUTED
-- [ ] public read published — NOT EXECUTED
-- [ ] draft/archived blocked — NOT EXECUTED
-- [ ] details/photos — NOT EXECUTED
-- [ ] categories/brands — NOT EXECUTED
-- [ ] storage upload/delete — NOT EXECUTED
