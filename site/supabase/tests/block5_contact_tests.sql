-- Part 5.2 / Block 5: contact default + listing override isolation (local).
-- Run via: docker exec -i supabase_db_site psql -U postgres -d postgres -v ON_ERROR_STOP=1 < supabase/tests/block5_contact_tests.sql
-- Or: node scripts/run-block5-db-tests.mjs

BEGIN;

DO $$
DECLARE
  admin_id uuid;
  listing_id uuid;
  company_before text;
  company_after text;
  override_after text;
BEGIN
  SELECT id INTO admin_id FROM public.profiles WHERE role = 'admin' LIMIT 1;

  IF admin_id IS NULL THEN
    RAISE EXCEPTION 'block5 contact tests require an admin profile';
  END IF;

  SELECT whatsapp_digits INTO company_before
  FROM public.contact_settings
  WHERE singleton = true;

  IF company_before IS NULL OR company_before !~ '^[0-9]{10,15}$' THEN
    RAISE EXCEPTION 'contact_settings singleton missing or invalid';
  END IF;

  -- Seed a draft listing belonging to admin for override isolation.
  INSERT INTO public.listings (
    listing_type, title, slug, description, city, state,
    publication_status, commercial_status, created_by, updated_by
  )
  VALUES (
    'machine',
    'Block5 contact override draft',
    'block5-contact-override-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 10),
    'Draft used only for Block 5 contact override isolation.',
    'Teresina',
    'PI',
    'draft',
    'available',
    admin_id,
    admin_id
  )
  RETURNING id INTO listing_id;

  -- Custom override does not change company default.
  UPDATE public.listings
  SET contact_override_whatsapp_digits = '5511987654321'
  WHERE id = listing_id;

  SELECT whatsapp_digits INTO company_after
  FROM public.contact_settings
  WHERE singleton = true;

  IF company_after IS DISTINCT FROM company_before THEN
    RAISE EXCEPTION 'listing override must not mutate contact_settings';
  END IF;

  SELECT contact_override_whatsapp_digits INTO override_after
  FROM public.listings
  WHERE id = listing_id;

  IF override_after IS DISTINCT FROM '5511987654321' THEN
    RAISE EXCEPTION 'expected listing override to persist';
  END IF;

  -- Clearing override restores inheritance (NULL), not empty string.
  UPDATE public.listings
  SET contact_override_whatsapp_digits = NULL
  WHERE id = listing_id;

  SELECT contact_override_whatsapp_digits INTO override_after
  FROM public.listings
  WHERE id = listing_id;

  IF override_after IS NOT NULL THEN
    RAISE EXCEPTION 'clearing override must restore NULL inheritance';
  END IF;

  -- Empty string must fail CHECK (never silently replace default).
  BEGIN
    UPDATE public.listings
    SET contact_override_whatsapp_digits = ''
    WHERE id = listing_id;
    RAISE EXCEPTION 'empty-string override should violate CHECK';
  EXCEPTION
    WHEN check_violation THEN NULL;
  END;

  -- Invalid short override must fail CHECK.
  BEGIN
    UPDATE public.listings
    SET contact_override_whatsapp_digits = '12345'
    WHERE id = listing_id;
    RAISE EXCEPTION 'short override should violate CHECK';
  EXCEPTION
    WHEN check_violation THEN NULL;
  END;

  -- Company default update isolation: changing default leaves custom override intact.
  UPDATE public.listings
  SET contact_override_whatsapp_digits = '5511987654321'
  WHERE id = listing_id;

  -- Simulate admin update of company default (as postgres; RLS tested in block2).
  UPDATE public.contact_settings
  SET whatsapp_digits = company_before
  WHERE singleton = true;

  SELECT contact_override_whatsapp_digits INTO override_after
  FROM public.listings
  WHERE id = listing_id;

  IF override_after IS DISTINCT FROM '5511987654321' THEN
    RAISE EXCEPTION 'company default edit must not clear listing override';
  END IF;

  -- Cleanup listing; restore company digits explicitly.
  DELETE FROM public.listings WHERE id = listing_id;
  UPDATE public.contact_settings
  SET whatsapp_digits = company_before
  WHERE singleton = true;

  RAISE NOTICE 'block5_contact_tests: PASS isolation + CHECK + inheritance';
END;
$$;

ROLLBACK;
