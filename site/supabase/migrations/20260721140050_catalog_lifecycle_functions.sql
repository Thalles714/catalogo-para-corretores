-- Part 5.2 / Block 2: role-dependent catalog lifecycle foundations.
-- Kept separate from the enum migration because PostgreSQL requires the new
-- enum value to be committed before it may be used in functions or policies.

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

COMMENT ON FUNCTION public.is_editor() IS
  'Returns true only when the current authenticated subject has profiles.role = editor.';
COMMENT ON FUNCTION public.can_manage_catalog() IS
  'Returns true for the current admin or editor. Use for catalog, hero, and contact-settings RLS only.';
COMMENT ON FUNCTION public.can_manage_users() IS
  'Returns true only for the current admin. No client-facing users management policy is created in Block 2.';

ALTER TABLE public.listings
  ADD COLUMN IF NOT EXISTS updated_by uuid NULL REFERENCES public.profiles (id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS published_by uuid NULL REFERENCES public.profiles (id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS archived_at timestamptz NULL,
  ADD COLUMN IF NOT EXISTS archived_by uuid NULL REFERENCES public.profiles (id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS version integer NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS contact_override_whatsapp_digits text NULL;

ALTER TABLE public.listings
  DROP CONSTRAINT IF EXISTS listings_version_positive,
  ADD CONSTRAINT listings_version_positive CHECK (version >= 1),
  DROP CONSTRAINT IF EXISTS listings_contact_override_digits,
  ADD CONSTRAINT listings_contact_override_digits CHECK (
    contact_override_whatsapp_digits IS NULL
    OR contact_override_whatsapp_digits ~ '^[0-9]{10,15}$'
  );

CREATE OR REPLACE FUNCTION public.apply_listing_lifecycle_audit()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  actor uuid := auth.uid();
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.created_by := COALESCE(NEW.created_by, actor);
    NEW.updated_by := COALESCE(NEW.updated_by, actor);
    RETURN NEW;
  END IF;

  IF (to_jsonb(NEW) - 'updated_at' - 'version' - 'updated_by')
      IS DISTINCT FROM
     (to_jsonb(OLD) - 'updated_at' - 'version' - 'updated_by') THEN
    NEW.version := OLD.version + 1;
    NEW.updated_by := actor;
  END IF;

  IF NEW.publication_status = 'published'::public.publication_status
     AND OLD.publication_status IS DISTINCT FROM 'published'::public.publication_status THEN
    NEW.published_at := COALESCE(NEW.published_at, timezone('utc', now()));
    NEW.published_by := actor;
  END IF;

  IF NEW.publication_status = 'archived'::public.publication_status
     AND OLD.publication_status IS DISTINCT FROM 'archived'::public.publication_status THEN
    NEW.archived_at := timezone('utc', now());
    NEW.archived_by := actor;
  ELSIF OLD.publication_status = 'archived'::public.publication_status
     AND NEW.publication_status IS DISTINCT FROM 'archived'::public.publication_status THEN
    NEW.archived_at := NULL;
    NEW.archived_by := NULL;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_listings_lifecycle_audit ON public.listings;
CREATE TRIGGER trg_listings_lifecycle_audit
  BEFORE INSERT OR UPDATE ON public.listings
  FOR EACH ROW EXECUTE FUNCTION public.apply_listing_lifecycle_audit();

CREATE OR REPLACE FUNCTION public.listing_publish_validation_errors(p_listing_id uuid)
RETURNS text[]
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  listing public.listings%ROWTYPE;
  errors text[] := ARRAY[]::text[];
BEGIN
  SELECT * INTO listing FROM public.listings WHERE id = p_listing_id;
  IF NOT FOUND THEN
    RETURN ARRAY['listing_not_found'];
  END IF;

  IF btrim(listing.title) = '' THEN errors := errors || 'title_required'; END IF;
  IF btrim(listing.slug) = '' THEN errors := errors || 'slug_required'; END IF;
  IF btrim(listing.description) = '' THEN errors := errors || 'description_required'; END IF;
  IF btrim(listing.city) = '' THEN errors := errors || 'city_required'; END IF;
  IF listing.category_id IS NULL THEN errors := errors || 'category_required'; END IF;

  IF listing.listing_type = 'machine'::public.listing_type THEN
    IF NOT EXISTS (SELECT 1 FROM public.machine_details WHERE listing_id = listing.id) THEN
      errors := errors || 'machine_details_required';
    END IF;
  ELSIF NOT EXISTS (SELECT 1 FROM public.rural_property_details WHERE listing_id = listing.id) THEN
    errors := errors || 'rural_property_details_required';
  END IF;

  RETURN errors;
END;
$$;

CREATE OR REPLACE FUNCTION public.enforce_listing_publish_validation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  errors text[];
BEGIN
  -- Trusted migration/seed execution has no authenticated subject. It may
  -- create the listing before its mandatory detail row; client writes must
  -- still create drafts and promote only after validation.
  IF TG_OP = 'INSERT' AND auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;

  IF NEW.publication_status = 'published'::public.publication_status
     AND (
       TG_OP = 'INSERT'
       OR OLD.publication_status IS DISTINCT FROM 'published'::public.publication_status
       OR NEW.title IS DISTINCT FROM OLD.title
       OR NEW.slug IS DISTINCT FROM OLD.slug
       OR NEW.description IS DISTINCT FROM OLD.description
       OR NEW.city IS DISTINCT FROM OLD.city
       OR NEW.category_id IS DISTINCT FROM OLD.category_id
     ) THEN
    IF TG_OP = 'INSERT' THEN
      RAISE EXCEPTION 'create listings as draft before publishing'
        USING ERRCODE = 'check_violation';
    END IF;
    errors := public.listing_publish_validation_errors(NEW.id);
    IF cardinality(errors) > 0 THEN
      RAISE EXCEPTION 'listing cannot be published: %', array_to_string(errors, ', ')
        USING ERRCODE = 'check_violation';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_listings_publish_validation ON public.listings;
CREATE TRIGGER trg_listings_publish_validation
  BEFORE UPDATE OF publication_status, title, slug, description, city, category_id ON public.listings
  FOR EACH ROW EXECUTE FUNCTION public.enforce_listing_publish_validation();

DROP TRIGGER IF EXISTS trg_listings_publish_validation_insert ON public.listings;
CREATE TRIGGER trg_listings_publish_validation_insert
  BEFORE INSERT ON public.listings
  FOR EACH ROW EXECUTE FUNCTION public.enforce_listing_publish_validation();

CREATE INDEX IF NOT EXISTS idx_listings_updated_by ON public.listings (updated_by);
CREATE INDEX IF NOT EXISTS idx_listings_archived_at ON public.listings (archived_at DESC)
  WHERE publication_status = 'archived';

REVOKE ALL ON FUNCTION public.is_editor() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.can_manage_catalog() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.can_manage_users() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.apply_listing_lifecycle_audit() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.listing_publish_validation_errors(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.enforce_listing_publish_validation() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_editor() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.can_manage_catalog() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.can_manage_users() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.listing_publish_validation_errors(uuid) TO authenticated;
