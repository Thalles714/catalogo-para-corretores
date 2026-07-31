-- B6.4: optional schedule window for Home Destaques (Modelo A).
-- Timestamps stored as timestamptz (UTC). Admin UI uses America/Sao_Paulo (fixed UTC−3).
-- Public on-air = is_active + title + highlight image + within window.
-- Null starts_at / ends_at = open-ended on that side.

ALTER TABLE public.home_hero_slots
  ADD COLUMN IF NOT EXISTS starts_at timestamptz NULL,
  ADD COLUMN IF NOT EXISTS ends_at timestamptz NULL;

COMMENT ON COLUMN public.home_hero_slots.starts_at IS
  'Optional UTC instant when the banner may go on air (inclusive). NULL = no start bound. Admin edits in America/Sao_Paulo.';
COMMENT ON COLUMN public.home_hero_slots.ends_at IS
  'Optional UTC instant when the banner leaves the air (exclusive). NULL = no end bound. Admin edits in America/Sao_Paulo.';

ALTER TABLE public.home_hero_slots
  DROP CONSTRAINT IF EXISTS home_hero_slots_schedule_order;

ALTER TABLE public.home_hero_slots
  ADD CONSTRAINT home_hero_slots_schedule_order
  CHECK (
    starts_at IS NULL
    OR ends_at IS NULL
    OR ends_at > starts_at
  );

COMMENT ON TABLE public.home_hero_slots IS
  'Modelo A: two fixed Home Destaques banners. Public on-air = is_active + title + highlight_storage_path + within [starts_at, ends_at). Cache/revalidate may lag the exact boundary.';

CREATE OR REPLACE FUNCTION public.validate_home_hero_slot()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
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

  IF NEW.starts_at IS NOT NULL
     AND NEW.ends_at IS NOT NULL
     AND NEW.ends_at <= NEW.starts_at THEN
    RAISE EXCEPTION 'ends_at must be after starts_at'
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
    IF NEW.cta_kind::text NOT IN ('url', 'company_whatsapp') THEN
      RAISE EXCEPTION 'cta_kind must be url or company_whatsapp'
        USING ERRCODE = 'check_violation';
    END IF;
    IF NEW.cta_kind::text = 'url'
       AND (NEW.cta_url IS NULL OR btrim(NEW.cta_url) = '') THEN
      RAISE EXCEPTION 'cta_url is required when cta_kind is url'
        USING ERRCODE = 'check_violation';
    END IF;
    IF NEW.cta_kind::text = 'company_whatsapp' THEN
      NEW.cta_url := NULL;
    END IF;
  END IF;

  NEW.updated_by := auth.uid();
  RETURN NEW;
END;
$$;

-- Public storage read only while the bound slot is on air (active + complete fields + window).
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
          AND (s.starts_at IS NULL OR s.starts_at <= now())
          AND (s.ends_at IS NULL OR s.ends_at > now())
      )
    )
  );
