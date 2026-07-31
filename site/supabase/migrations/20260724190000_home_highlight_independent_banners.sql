-- Home Destaques as independent promotional banners (Modelo A — no catalog coupling).
-- Spec: docs/PART-5-2-HOME-HIGHLIGHTS-INDEPENDENT-BANNERS-SPEC.md
-- Snapshot once: title + textual price + public listing URL only (never UPDATE below).
-- NEVER copy listing photos / cover paths / photo IDs / live sync fields.
-- Legacy listing_id / image_id are nulled here and dropped in 20260724191000_*.

DO $$ BEGIN
  CREATE TYPE public.home_hero_layout AS ENUM (
    'left_content',
    'right_content',
    'center_content'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.home_hero_cta_kind AS ENUM (
    'url',
    'company_whatsapp'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Environments that already created the interim 'whatsapp' label.
DO $$ BEGIN
  ALTER TYPE public.home_hero_cta_kind ADD VALUE IF NOT EXISTS 'company_whatsapp';
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE public.home_hero_slots
  ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS layout public.home_hero_layout NOT NULL DEFAULT 'left_content',
  ADD COLUMN IF NOT EXISTS eyebrow text NULL,
  ADD COLUMN IF NOT EXISTS title text NULL,
  ADD COLUMN IF NOT EXISTS body text NULL,
  ADD COLUMN IF NOT EXISTS price_label text NULL,
  ADD COLUMN IF NOT EXISTS cta_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS cta_label text NULL,
  ADD COLUMN IF NOT EXISTS cta_kind public.home_hero_cta_kind NULL,
  ADD COLUMN IF NOT EXISTS cta_url text NULL;

COMMENT ON COLUMN public.home_hero_slots.is_active IS
  'When false, Home shows section placeholder for this slot.';
COMMENT ON COLUMN public.home_hero_slots.layout IS
  'Pre-approved banner layout: left_content | right_content | center_content.';
COMMENT ON COLUMN public.home_hero_slots.eyebrow IS
  'Optional short callout (e.g. Black Friday).';
COMMENT ON COLUMN public.home_hero_slots.title IS
  'Banner title. Required (with image) for a complete active slot.';
COMMENT ON COLUMN public.home_hero_slots.body IS
  'Optional complementary text (1–2 lines).';
COMMENT ON COLUMN public.home_hero_slots.price_label IS
  'Optional free-form promotional price text — not synced from listings.';
COMMENT ON COLUMN public.home_hero_slots.cta_enabled IS
  'Optional CTA button.';
COMMENT ON COLUMN public.home_hero_slots.cta_label IS
  'CTA button label when cta_enabled.';
COMMENT ON COLUMN public.home_hero_slots.cta_kind IS
  'url = cta_url; company_whatsapp = resolve company default at read time (never store digits on the banner).';
COMMENT ON COLUMN public.home_hero_slots.cta_url IS
  'Internal or external URL when cta_kind = url. Never auto-synced from listings after snapshot.';
COMMENT ON COLUMN public.home_hero_slots.listing_id IS
  'LEGACY — nulled in this migration; dropped in 20260724191000. Must not be used by app readers.';
COMMENT ON COLUMN public.home_hero_slots.image_id IS
  'LEGACY listing_photos coupling — nulled here; dropped in 20260724191000.';

COMMENT ON TABLE public.home_hero_slots IS
  'Exactly two Home Destaques banner slots (Modelo A). Independent of the catalog. Complete active slot = is_active + non-empty title + highlight_storage_path; otherwise section placeholder. Never fallback to listings or listing_photos.';

-- Pause listing-era validation while snapshotting and detaching.
DROP TRIGGER IF EXISTS trg_home_hero_slots_validate ON public.home_hero_slots;

-- One-time snapshot: ONLY title, textual price, public URL. Never photos/cover/IDs/category/location/status sync.
UPDATE public.home_hero_slots AS s
SET
  title = COALESCE(
    NULLIF(btrim(s.title), ''),
    NULLIF(btrim(l.title), ''),
    'Destaque'
  ),
  price_label = COALESCE(
    NULLIF(btrim(s.price_label), ''),
    CASE
      WHEN l.price_cents IS NULL THEN NULL
      ELSE 'R$ ' || trim(to_char(l.price_cents / 100.0, 'FM999G999G999G990D00'))
    END
  ),
  layout = CASE
    WHEN s.slot = 1 THEN 'left_content'::public.home_hero_layout
    ELSE 'right_content'::public.home_hero_layout
  END,
  cta_enabled = true,
  cta_label = COALESCE(NULLIF(btrim(s.cta_label), ''), 'Saiba mais'),
  cta_kind = 'url'::public.home_hero_cta_kind,
  cta_url = COALESCE(
    NULLIF(btrim(s.cta_url), ''),
    CASE l.listing_type
      WHEN 'machine'::public.listing_type THEN '/maquinas/' || l.slug
      WHEN 'rural_property'::public.listing_type THEN '/fazendas-sitios/' || l.slug
      ELSE NULL
    END
  ),
  is_active = true
FROM public.listings AS l
WHERE s.listing_id IS NOT NULL AND s.listing_id = l.id;

ALTER TABLE public.home_hero_slots
  ALTER COLUMN listing_id DROP NOT NULL;

ALTER TABLE public.home_hero_slots
  DROP CONSTRAINT IF EXISTS home_hero_slots_listing_unique;

-- Detach catalog permanently for app resolution.
UPDATE public.home_hero_slots
SET listing_id = NULL, image_id = NULL
WHERE listing_id IS NOT NULL OR image_id IS NOT NULL;

-- Ensure both addressable slots exist.
INSERT INTO public.home_hero_slots (slot, listing_id, image_id, is_active, layout, title)
VALUES
  (1, NULL, NULL, false, 'left_content', NULL),
  (2, NULL, NULL, false, 'right_content', NULL)
ON CONFLICT (slot) DO NOTHING;

CREATE OR REPLACE FUNCTION public.validate_home_hero_slot()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  -- Banners must not keep listing_photos coupling.
  IF NEW.image_id IS NOT NULL THEN
    RAISE EXCEPTION 'home hero slots must not reference listing_photos.image_id'
      USING ERRCODE = 'check_violation';
  END IF;

  -- listing_id is deprecated; reject new associations.
  IF NEW.listing_id IS NOT NULL THEN
    RAISE EXCEPTION 'home hero slots are independent banners and must not reference listings'
      USING ERRCODE = 'check_violation';
  END IF;

  IF NEW.highlight_storage_path IS NOT NULL
     AND NOT public.home_highlight_storage_path_is_valid(NEW.slot, NEW.highlight_storage_path) THEN
    RAISE EXCEPTION 'highlight_storage_path must match {slot}/{uuid}.{ext} for this slot'
      USING ERRCODE = 'check_violation';
  END IF;

  IF NEW.highlight_alt_text IS NOT NULL AND char_length(NEW.highlight_alt_text) > 180 THEN
    RAISE EXCEPTION 'highlight_alt_text exceeds 180 characters'
      USING ERRCODE = 'check_violation';
  END IF;

  IF NEW.eyebrow IS NOT NULL AND char_length(NEW.eyebrow) > 80 THEN
    RAISE EXCEPTION 'eyebrow exceeds 80 characters'
      USING ERRCODE = 'check_violation';
  END IF;

  IF NEW.title IS NOT NULL AND char_length(NEW.title) > 120 THEN
    RAISE EXCEPTION 'title exceeds 120 characters'
      USING ERRCODE = 'check_violation';
  END IF;

  IF NEW.body IS NOT NULL AND char_length(NEW.body) > 280 THEN
    RAISE EXCEPTION 'body exceeds 280 characters'
      USING ERRCODE = 'check_violation';
  END IF;

  IF NEW.price_label IS NOT NULL AND char_length(NEW.price_label) > 80 THEN
    RAISE EXCEPTION 'price_label exceeds 80 characters'
      USING ERRCODE = 'check_violation';
  END IF;

  IF NEW.cta_label IS NOT NULL AND char_length(NEW.cta_label) > 40 THEN
    RAISE EXCEPTION 'cta_label exceeds 40 characters'
      USING ERRCODE = 'check_violation';
  END IF;

  IF NEW.cta_url IS NOT NULL AND char_length(NEW.cta_url) > 2048 THEN
    RAISE EXCEPTION 'cta_url exceeds 2048 characters'
      USING ERRCODE = 'check_violation';
  END IF;

  IF NEW.cta_enabled THEN
    IF NEW.cta_label IS NULL OR btrim(NEW.cta_label) = '' THEN
      RAISE EXCEPTION 'cta_label is required when cta_enabled'
        USING ERRCODE = 'check_violation';
    END IF;
    IF NEW.cta_kind IS NULL THEN
      RAISE EXCEPTION 'cta_kind is required when cta_enabled'
        USING ERRCODE = 'check_violation';
    END IF;
    IF NEW.cta_kind::text NOT IN ('url', 'company_whatsapp', 'whatsapp') THEN
      RAISE EXCEPTION 'cta_kind must be url or company_whatsapp'
        USING ERRCODE = 'check_violation';
    END IF;
    IF NEW.cta_kind::text IN ('company_whatsapp', 'whatsapp') THEN
      NEW.cta_url := NULL;
    ELSIF NEW.cta_kind::text = 'url'
       AND (NEW.cta_url IS NULL OR btrim(NEW.cta_url) = '') THEN
      RAISE EXCEPTION 'cta_url is required when cta_kind is url'
        USING ERRCODE = 'check_violation';
    END IF;
  END IF;

  NEW.updated_by := auth.uid();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_home_hero_slots_validate ON public.home_hero_slots;
CREATE TRIGGER trg_home_hero_slots_validate
  BEFORE INSERT OR UPDATE ON public.home_hero_slots
  FOR EACH ROW EXECUTE FUNCTION public.validate_home_hero_slot();

REVOKE ALL ON FUNCTION public.validate_home_hero_slot() FROM PUBLIC;

-- Public may read all banner rows (incomplete → app shows placeholder assets).
DROP POLICY IF EXISTS home_hero_slots_select_public_valid ON public.home_hero_slots;
CREATE POLICY home_hero_slots_select_public
  ON public.home_hero_slots FOR SELECT
  TO anon, authenticated
  USING (true);

-- Storage: signed URL for any path bound to a slot (admin) or complete active public banner.
DROP POLICY IF EXISTS home_highlights_select_public_or_admin ON storage.objects;
CREATE POLICY home_highlights_select_public_or_admin
  ON storage.objects FOR SELECT
  TO anon, authenticated
  USING (
    bucket_id = 'home-highlights'
    AND (
      public.can_manage_users()
      OR EXISTS (
        SELECT 1
        FROM public.home_hero_slots s
        WHERE s.highlight_storage_path = name
          AND s.is_active = true
          AND s.title IS NOT NULL
          AND btrim(s.title) <> ''
          AND s.highlight_storage_path IS NOT NULL
      )
    )
  );

UPDATE storage.buckets
SET file_size_limit = 3145728
WHERE id = 'home-highlights';
