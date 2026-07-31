-- Home Destaques: storage infrastructure ONLY (bucket + exclusive path columns).
-- AUDIT NOTE (proteções / Modelo A):
--   This file previously mixed listing-coupled validation (published listing required).
--   That contradicted the approved independent-banner model.
--   It is now limited to media infrastructure. Banner fields + detachment live in
--   20260724190000_*; legacy listing_id/image_id removal in 20260724191000_*.
-- Spec: docs/PART-5-2-HOME-HIGHLIGHTS-INDEPENDENT-BANNERS-SPEC.md
-- Path convention in bucket home-highlights: {slot}/{uuid}.{jpg|jpeg|png|webp}

ALTER TABLE public.home_hero_slots
  ADD COLUMN IF NOT EXISTS highlight_storage_path text NULL,
  ADD COLUMN IF NOT EXISTS highlight_alt_text text NULL;

COMMENT ON COLUMN public.home_hero_slots.highlight_storage_path IS
  'Exclusive Home highlight image path in bucket home-highlights. Never a listing_photos path.';
COMMENT ON COLUMN public.home_hero_slots.highlight_alt_text IS
  'Optional alt text for the exclusive highlight image.';

CREATE OR REPLACE FUNCTION public.home_highlight_storage_path_is_valid(
  p_slot smallint,
  p_path text
)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT
    p_slot IN (1, 2)
    AND p_path IS NOT NULL
    AND p_path ~
      ('^' || p_slot::text || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|jpeg|png|webp)$');
$$;

REVOKE ALL ON FUNCTION public.home_highlight_storage_path_is_valid(smallint, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.home_highlight_storage_path_is_valid(smallint, text) TO anon, authenticated;

-- Admin may clear a slot row when needed (slots themselves remain addressable 1/2).
DROP POLICY IF EXISTS home_hero_slots_delete_admin ON public.home_hero_slots;
CREATE POLICY home_hero_slots_delete_admin
  ON public.home_hero_slots FOR DELETE TO authenticated
  USING (public.can_manage_users());

GRANT DELETE ON public.home_hero_slots TO authenticated;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'home-highlights',
  'home-highlights',
  false,
  3145728,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE
SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Interim storage SELECT: admin always; anon when path is bound to a slot row.
-- (Final public completeness rules are refined in 20260724190000_*.)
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
      )
    )
  );

DROP POLICY IF EXISTS home_highlights_insert_admin ON storage.objects;
CREATE POLICY home_highlights_insert_admin
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'home-highlights'
    AND public.can_manage_users()
  );

DROP POLICY IF EXISTS home_highlights_update_admin ON storage.objects;
CREATE POLICY home_highlights_update_admin
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'home-highlights' AND public.can_manage_users())
  WITH CHECK (bucket_id = 'home-highlights' AND public.can_manage_users());

DROP POLICY IF EXISTS home_highlights_delete_admin ON storage.objects;
CREATE POLICY home_highlights_delete_admin
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'home-highlights' AND public.can_manage_users());
