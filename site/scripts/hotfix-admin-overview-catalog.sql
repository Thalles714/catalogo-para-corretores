-- Align remote schema + clear demo seed so admin indicators match a clean catalog.
-- Run in Supabase SQL Editor (project piaui-catalogo-dev).

-- 1) Column required by admin list/overview (from catalog lifecycle migration)
ALTER TABLE public.listings
  ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'listings_version_positive'
  ) THEN
    ALTER TABLE public.listings
      ADD CONSTRAINT listings_version_positive CHECK (version >= 1);
  END IF;
END $$;

-- 2) Remove demo seed listings (and cascaded details/photos)
DELETE FROM public.listings
WHERE slug LIKE 'demo-%';

-- Optional: remove demo taxonomy too (safe if unused)
DELETE FROM public.categories WHERE slug LIKE 'demo-%';
DELETE FROM public.brands WHERE slug LIKE 'demo-%';

-- 3) Verify — expect zeros if only demo data existed
SELECT
  (SELECT count(*) FROM public.listings) AS total,
  (SELECT count(*) FROM public.listings WHERE publication_status = 'published') AS published,
  (SELECT count(*) FROM public.listings WHERE publication_status = 'draft') AS drafts;
