-- 004: Row Level Security for catalog and profiles

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.brands ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.listings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.machine_details ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rural_property_details ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.listing_photos ENABLE ROW LEVEL SECURITY;

-- Helper: listing is publicly readable (published only; sold included for detail URL)
CREATE OR REPLACE FUNCTION public.is_published_listing(p_listing_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.listings l
    WHERE l.id = p_listing_id
      AND l.publication_status = 'published'
  );
$$;

REVOKE ALL ON FUNCTION public.is_published_listing(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_published_listing(uuid) TO anon, authenticated;

-- ---------- profiles ----------
DROP POLICY IF EXISTS profiles_select_own_or_admin ON public.profiles;
CREATE POLICY profiles_select_own_or_admin
  ON public.profiles FOR SELECT
  TO authenticated
  USING (id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS profiles_no_insert_client ON public.profiles;
-- Inserts come from trigger (security definer) or service role; no client insert policy.

DROP POLICY IF EXISTS profiles_update_own_non_role ON public.profiles;
-- No UPDATE policy for authenticated: role elevation blocked. Admins manage via SQL/service role.

-- ---------- categories ----------
DROP POLICY IF EXISTS categories_select_public_active ON public.categories;
CREATE POLICY categories_select_public_active
  ON public.categories FOR SELECT
  TO anon, authenticated
  USING (is_active = true OR public.is_admin());

DROP POLICY IF EXISTS categories_write_admin ON public.categories;
CREATE POLICY categories_write_admin
  ON public.categories FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ---------- brands ----------
DROP POLICY IF EXISTS brands_select_public_active ON public.brands;
CREATE POLICY brands_select_public_active
  ON public.brands FOR SELECT
  TO anon, authenticated
  USING (is_active = true OR public.is_admin());

DROP POLICY IF EXISTS brands_write_admin ON public.brands;
CREATE POLICY brands_write_admin
  ON public.brands FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ---------- listings ----------
DROP POLICY IF EXISTS listings_select_published_or_admin ON public.listings;
CREATE POLICY listings_select_published_or_admin
  ON public.listings FOR SELECT
  TO anon, authenticated
  USING (
    publication_status = 'published'
    OR public.is_admin()
  );

DROP POLICY IF EXISTS listings_insert_admin ON public.listings;
CREATE POLICY listings_insert_admin
  ON public.listings FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS listings_update_admin ON public.listings;
CREATE POLICY listings_update_admin
  ON public.listings FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS listings_delete_admin ON public.listings;
CREATE POLICY listings_delete_admin
  ON public.listings FOR DELETE
  TO authenticated
  USING (public.is_admin());

-- ---------- machine_details ----------
DROP POLICY IF EXISTS machine_details_select_published_or_admin ON public.machine_details;
CREATE POLICY machine_details_select_published_or_admin
  ON public.machine_details FOR SELECT
  TO anon, authenticated
  USING (public.is_published_listing(listing_id) OR public.is_admin());

DROP POLICY IF EXISTS machine_details_write_admin ON public.machine_details;
CREATE POLICY machine_details_write_admin
  ON public.machine_details FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ---------- rural_property_details ----------
DROP POLICY IF EXISTS rural_details_select_published_or_admin ON public.rural_property_details;
CREATE POLICY rural_details_select_published_or_admin
  ON public.rural_property_details FOR SELECT
  TO anon, authenticated
  USING (public.is_published_listing(listing_id) OR public.is_admin());

DROP POLICY IF EXISTS rural_details_write_admin ON public.rural_property_details;
CREATE POLICY rural_details_write_admin
  ON public.rural_property_details FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ---------- listing_photos ----------
DROP POLICY IF EXISTS listing_photos_select_published_or_admin ON public.listing_photos;
CREATE POLICY listing_photos_select_published_or_admin
  ON public.listing_photos FOR SELECT
  TO anon, authenticated
  USING (public.is_published_listing(listing_id) OR public.is_admin());

DROP POLICY IF EXISTS listing_photos_write_admin ON public.listing_photos;
CREATE POLICY listing_photos_write_admin
  ON public.listing_photos FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

COMMENT ON POLICY listings_select_published_or_admin ON public.listings IS
  'Public may read all published rows including sold (detail URL). Main catalog filters exclude sold in the app query layer (STATUS-BEHAVIOR.md).';
