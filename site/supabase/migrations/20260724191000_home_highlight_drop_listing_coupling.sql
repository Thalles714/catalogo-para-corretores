-- Corrective migration: remove catalog coupling columns from home_hero_slots.
-- Spec: docs/PART-5-2-HOME-HIGHLIGHTS-INDEPENDENT-BANNERS-SPEC.md
--
-- Decision: keep 180000 (infra) + 190000 (Modelo A fields/snapshot) and add this
-- corrective drop so the active model has no listing_id / image_id / FKs.
-- Safe locally only — no remote migration in this workstream.
--
-- After this migration the active schema for banners has no listing FK and no
-- listing_photos FK. Application readers must never select those columns.

-- Prefer company_whatsapp label (interim 'whatsapp' may exist from early 190000).
DO $$ BEGIN
  ALTER TYPE public.home_hero_cta_kind ADD VALUE IF NOT EXISTS 'company_whatsapp';
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  UPDATE public.home_hero_slots
  SET cta_kind = 'company_whatsapp'::public.home_hero_cta_kind
  WHERE cta_kind::text = 'whatsapp';
EXCEPTION WHEN others THEN NULL;
END $$;

-- Ensure trigger no longer references dropped columns after they go away.
DROP TRIGGER IF EXISTS trg_home_hero_slots_validate ON public.home_hero_slots;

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
    -- company_whatsapp: store type only; digits resolved at read time from contact_settings.
    IF NEW.cta_kind::text = 'company_whatsapp' THEN
      NEW.cta_url := NULL;
    END IF;
  END IF;

  NEW.updated_by := auth.uid();
  RETURN NEW;
END;
$$;

ALTER TABLE public.home_hero_slots
  DROP CONSTRAINT IF EXISTS home_hero_slots_listing_unique;

ALTER TABLE public.home_hero_slots
  DROP CONSTRAINT IF EXISTS home_hero_slots_listing_id_fkey;

ALTER TABLE public.home_hero_slots
  DROP CONSTRAINT IF EXISTS home_hero_slots_image_id_fkey;

ALTER TABLE public.home_hero_slots
  DROP COLUMN IF EXISTS listing_id;

ALTER TABLE public.home_hero_slots
  DROP COLUMN IF EXISTS image_id;

COMMENT ON TABLE public.home_hero_slots IS
  'Modelo A: two fixed Home Destaques banners. No listing_id, no image_id, no catalog FK. Spec: PART-5-2-HOME-HIGHLIGHTS-INDEPENDENT-BANNERS-SPEC.md';

CREATE TRIGGER trg_home_hero_slots_validate
  BEFORE INSERT OR UPDATE ON public.home_hero_slots
  FOR EACH ROW EXECUTE FUNCTION public.validate_home_hero_slot();

REVOKE ALL ON FUNCTION public.validate_home_hero_slot() FROM PUBLIC;

-- Ensure both fixed slots always exist (deactivate ≠ delete).
INSERT INTO public.home_hero_slots (slot, is_active, layout, title)
VALUES
  (1, false, 'left_content', NULL),
  (2, false, 'right_content', NULL)
ON CONFLICT (slot) DO NOTHING;
