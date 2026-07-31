-- Part 5.2 / Block 2: fixed home hero slots, contact defaults, and audit trail.

CREATE TABLE IF NOT EXISTS public.contact_settings (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  whatsapp_digits text NOT NULL CHECK (whatsapp_digits ~ '^[0-9]{10,15}$'),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_by uuid NULL REFERENCES public.profiles (id) ON DELETE SET NULL
);

COMMENT ON TABLE public.contact_settings IS
  'One public contact default. Listing-level contact_override_whatsapp_digits takes precedence when present.';

INSERT INTO public.contact_settings (singleton, whatsapp_digits)
VALUES (true, '5500000000000')
ON CONFLICT (singleton) DO NOTHING;

DROP TRIGGER IF EXISTS trg_contact_settings_updated_at ON public.contact_settings;
CREATE TRIGGER trg_contact_settings_updated_at
  BEFORE UPDATE ON public.contact_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.set_contact_settings_actor()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_by := auth.uid();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_contact_settings_actor ON public.contact_settings;
CREATE TRIGGER trg_contact_settings_actor
  BEFORE INSERT OR UPDATE ON public.contact_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_contact_settings_actor();

CREATE TABLE IF NOT EXISTS public.home_hero_slots (
  slot smallint PRIMARY KEY CHECK (slot IN (1, 2)),
  listing_id uuid NOT NULL REFERENCES public.listings (id) ON DELETE RESTRICT,
  image_id uuid NULL REFERENCES public.listing_photos (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_by uuid NULL REFERENCES public.profiles (id) ON DELETE SET NULL,
  CONSTRAINT home_hero_slots_listing_unique UNIQUE (listing_id)
);

COMMENT ON TABLE public.home_hero_slots IS
  'Exactly two addressable positions (1 and 2). Rows are optional; a missing or non-public row falls back to normal home merchandising.';

CREATE OR REPLACE FUNCTION public.validate_home_hero_slot()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  listing_is_eligible boolean;
BEGIN
  SELECT (
    l.publication_status = 'published'::public.publication_status
    AND l.commercial_status IN ('available'::public.commercial_status, 'reserved'::public.commercial_status)
  )
  INTO listing_is_eligible
  FROM public.listings l
  WHERE l.id = NEW.listing_id;

  IF listing_is_eligible IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'hero slots require a published, available or reserved listing'
      USING ERRCODE = 'check_violation';
  END IF;

  IF NEW.image_id IS NOT NULL AND NOT EXISTS (
    SELECT 1
    FROM public.listing_photos p
    WHERE p.id = NEW.image_id
      AND p.listing_id = NEW.listing_id
  ) THEN
    RAISE EXCEPTION 'hero image must belong to the selected listing'
      USING ERRCODE = 'foreign_key_violation';
  END IF;

  NEW.updated_by := auth.uid();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_home_hero_slots_validate ON public.home_hero_slots;
CREATE TRIGGER trg_home_hero_slots_validate
  BEFORE INSERT OR UPDATE ON public.home_hero_slots
  FOR EACH ROW EXECUTE FUNCTION public.validate_home_hero_slot();

DROP TRIGGER IF EXISTS trg_home_hero_slots_updated_at ON public.home_hero_slots;
CREATE TRIGGER trg_home_hero_slots_updated_at
  BEFORE UPDATE ON public.home_hero_slots
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DO $$ BEGIN
  CREATE TYPE public.admin_activity_action AS ENUM (
    'listing_created',
    'listing_updated',
    'listing_published',
    'listing_archived',
    'listing_restored',
    'listing_duplicated',
    'listing_commercial_status_changed',
    'hero_slot_updated',
    'contact_settings_updated'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS public.admin_activity_log (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor_id uuid NULL REFERENCES public.profiles (id) ON DELETE SET NULL,
  action public.admin_activity_action NOT NULL,
  entity_type text NOT NULL CHECK (entity_type IN ('listing', 'home_hero_slot', 'contact_settings')),
  entity_id uuid NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT admin_activity_log_metadata_object CHECK (jsonb_typeof(metadata) = 'object'),
  CONSTRAINT admin_activity_log_metadata_size CHECK (octet_length(metadata::text) <= 8192)
);

COMMENT ON TABLE public.admin_activity_log IS
  'Append-only operational history. Never store credentials, tokens, contact message bodies, or complete record diffs.';

CREATE INDEX IF NOT EXISTS idx_admin_activity_log_created_at_desc
  ON public.admin_activity_log (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_admin_activity_log_entity
  ON public.admin_activity_log (entity_type, entity_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_admin_activity_log_actor
  ON public.admin_activity_log (actor_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.record_admin_activity(
  p_action public.admin_activity_action,
  p_entity_type text,
  p_entity_id uuid DEFAULT NULL,
  p_metadata jsonb DEFAULT '{}'::jsonb
)
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  activity_id bigint;
BEGIN
  IF NOT public.can_manage_catalog() THEN
    RAISE EXCEPTION 'catalog permission required'
      USING ERRCODE = 'insufficient_privilege';
  END IF;

  IF p_entity_type NOT IN ('listing', 'home_hero_slot', 'contact_settings') THEN
    RAISE EXCEPTION 'unsupported activity entity type'
      USING ERRCODE = 'check_violation';
  END IF;

  IF jsonb_typeof(p_metadata) <> 'object' OR octet_length(p_metadata::text) > 8192 THEN
    RAISE EXCEPTION 'activity metadata must be a JSON object up to 8 KB'
      USING ERRCODE = 'check_violation';
  END IF;

  INSERT INTO public.admin_activity_log (actor_id, action, entity_type, entity_id, metadata)
  VALUES (auth.uid(), p_action, p_entity_type, p_entity_id, p_metadata)
  RETURNING id INTO activity_id;

  RETURN activity_id;
END;
$$;

REVOKE ALL ON FUNCTION public.set_contact_settings_actor() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.validate_home_hero_slot() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.record_admin_activity(public.admin_activity_action, text, uuid, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_admin_activity(public.admin_activity_action, text, uuid, jsonb) TO authenticated;
