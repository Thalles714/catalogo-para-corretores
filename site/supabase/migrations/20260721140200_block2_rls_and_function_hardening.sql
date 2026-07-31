-- Part 5.2 / Block 2: role-aware RLS. Writes remain restricted to catalog
-- operations; hard delete, user management, and Storage mutations stay denied.

ALTER TABLE public.contact_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.home_hero_slots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_activity_log ENABLE ROW LEVEL SECURITY;

-- Profiles remain the single role source of truth. There is intentionally no
-- INSERT/UPDATE/DELETE policy: clients cannot change roles, including their own.
DROP POLICY IF EXISTS profiles_select_own_or_admin ON public.profiles;
CREATE POLICY profiles_select_own_or_admin
  ON public.profiles FOR SELECT
  TO authenticated
  USING (id = auth.uid() OR public.can_manage_users());

-- Catalog taxonomy: admin and editor can manage it; hard deletion is deferred.
DROP POLICY IF EXISTS categories_select_public_active ON public.categories;
CREATE POLICY categories_select_public_active_or_catalog_manager
  ON public.categories FOR SELECT
  TO anon, authenticated
  USING (is_active = true OR public.can_manage_catalog());

DROP POLICY IF EXISTS categories_write_admin ON public.categories;
CREATE POLICY categories_insert_catalog_manager
  ON public.categories FOR INSERT TO authenticated
  WITH CHECK (public.can_manage_catalog());
CREATE POLICY categories_update_catalog_manager
  ON public.categories FOR UPDATE TO authenticated
  USING (public.can_manage_catalog())
  WITH CHECK (public.can_manage_catalog());

DROP POLICY IF EXISTS brands_select_public_active ON public.brands;
CREATE POLICY brands_select_public_active_or_catalog_manager
  ON public.brands FOR SELECT
  TO anon, authenticated
  USING (is_active = true OR public.can_manage_catalog());

DROP POLICY IF EXISTS brands_write_admin ON public.brands;
CREATE POLICY brands_insert_catalog_manager
  ON public.brands FOR INSERT TO authenticated
  WITH CHECK (public.can_manage_catalog());
CREATE POLICY brands_update_catalog_manager
  ON public.brands FOR UPDATE TO authenticated
  USING (public.can_manage_catalog())
  WITH CHECK (public.can_manage_catalog());

-- Listings and their detail rows: catalog mutations only; no DELETE policy.
DROP POLICY IF EXISTS listings_select_published_or_admin ON public.listings;
CREATE POLICY listings_select_published_or_catalog_manager
  ON public.listings FOR SELECT
  TO anon, authenticated
  USING (
    publication_status = 'published'::public.publication_status
    OR public.can_manage_catalog()
  );

DROP POLICY IF EXISTS listings_insert_admin ON public.listings;
DROP POLICY IF EXISTS listings_update_admin ON public.listings;
DROP POLICY IF EXISTS listings_delete_admin ON public.listings;
CREATE POLICY listings_insert_catalog_manager
  ON public.listings FOR INSERT TO authenticated
  WITH CHECK (public.can_manage_catalog());
CREATE POLICY listings_update_catalog_manager
  ON public.listings FOR UPDATE TO authenticated
  USING (public.can_manage_catalog())
  WITH CHECK (public.can_manage_catalog());

DROP POLICY IF EXISTS machine_details_select_published_or_admin ON public.machine_details;
CREATE POLICY machine_details_select_published_or_catalog_manager
  ON public.machine_details FOR SELECT
  TO anon, authenticated
  USING (public.is_published_listing(listing_id) OR public.can_manage_catalog());

DROP POLICY IF EXISTS machine_details_write_admin ON public.machine_details;
CREATE POLICY machine_details_insert_catalog_manager
  ON public.machine_details FOR INSERT TO authenticated
  WITH CHECK (public.can_manage_catalog());
CREATE POLICY machine_details_update_catalog_manager
  ON public.machine_details FOR UPDATE TO authenticated
  USING (public.can_manage_catalog())
  WITH CHECK (public.can_manage_catalog());

DROP POLICY IF EXISTS rural_details_select_published_or_admin ON public.rural_property_details;
CREATE POLICY rural_details_select_published_or_catalog_manager
  ON public.rural_property_details FOR SELECT
  TO anon, authenticated
  USING (public.is_published_listing(listing_id) OR public.can_manage_catalog());

DROP POLICY IF EXISTS rural_details_write_admin ON public.rural_property_details;
CREATE POLICY rural_details_insert_catalog_manager
  ON public.rural_property_details FOR INSERT TO authenticated
  WITH CHECK (public.can_manage_catalog());
CREATE POLICY rural_details_update_catalog_manager
  ON public.rural_property_details FOR UPDATE TO authenticated
  USING (public.can_manage_catalog())
  WITH CHECK (public.can_manage_catalog());

DROP POLICY IF EXISTS listing_photos_select_published_or_admin ON public.listing_photos;
CREATE POLICY listing_photos_select_published_or_catalog_manager
  ON public.listing_photos FOR SELECT
  TO anon, authenticated
  USING (public.is_published_listing(listing_id) OR public.can_manage_catalog());

DROP POLICY IF EXISTS listing_photos_write_admin ON public.listing_photos;
CREATE POLICY listing_photos_insert_catalog_manager
  ON public.listing_photos FOR INSERT TO authenticated
  WITH CHECK (public.can_manage_catalog());
CREATE POLICY listing_photos_update_catalog_manager
  ON public.listing_photos FOR UPDATE TO authenticated
  USING (public.can_manage_catalog())
  WITH CHECK (public.can_manage_catalog());

-- Only the published, catalog-visible subset can expose persisted hero choices.
-- A slot becomes invisible automatically when its listing is archived,
-- unpublished, sold, or removed from availability; home then uses its fallback.
CREATE POLICY home_hero_slots_select_public_valid
  ON public.home_hero_slots FOR SELECT
  TO anon, authenticated
  USING (
    public.can_manage_users()
    OR EXISTS (
      SELECT 1
      FROM public.listings l
      WHERE l.id = home_hero_slots.listing_id
        AND l.publication_status = 'published'::public.publication_status
        AND l.commercial_status IN ('available'::public.commercial_status, 'reserved'::public.commercial_status)
    )
  );

CREATE POLICY home_hero_slots_insert_admin
  ON public.home_hero_slots FOR INSERT TO authenticated
  WITH CHECK (public.can_manage_users());
CREATE POLICY home_hero_slots_update_admin
  ON public.home_hero_slots FOR UPDATE TO authenticated
  USING (public.can_manage_users())
  WITH CHECK (public.can_manage_users());

-- Default contact is readable by public pages. Only an admin may change it;
-- editors use existing defaults or a per-listing override, not global settings.
CREATE POLICY contact_settings_select_public
  ON public.contact_settings FOR SELECT
  TO anon, authenticated
  USING (true);
CREATE POLICY contact_settings_update_admin
  ON public.contact_settings FOR UPDATE TO authenticated
  USING (public.can_manage_users())
  WITH CHECK (public.can_manage_users());

-- The log is append-only. No table INSERT policy exists; callers must use the
-- narrowly validated record_admin_activity RPC. Only admins can read history.
CREATE POLICY admin_activity_log_select_admin
  ON public.admin_activity_log FOR SELECT TO authenticated
  USING (public.can_manage_users());

-- Storage upload/delete is postponed to Block 4. Keep public reads of
-- published listing folders, but remove all write policies now.
DROP POLICY IF EXISTS listing_images_insert_admin ON storage.objects;
DROP POLICY IF EXISTS listing_images_update_admin ON storage.objects;
DROP POLICY IF EXISTS listing_images_delete_admin ON storage.objects;

-- RLS policies cannot grant table privileges. Give public readers the minimum
-- SELECT access and catalog managers the mutations that their policies allow;
-- deliberately omit DELETE, profile mutation, and direct activity-log INSERT.
GRANT SELECT ON public.profiles TO authenticated;
GRANT SELECT ON public.categories, public.brands, public.listings,
  public.machine_details, public.rural_property_details, public.listing_photos
  TO anon, authenticated;
GRANT INSERT, UPDATE ON public.categories, public.brands, public.listings,
  public.machine_details, public.rural_property_details, public.listing_photos
  TO authenticated;
GRANT SELECT ON public.contact_settings, public.home_hero_slots TO anon, authenticated;
GRANT UPDATE ON public.contact_settings, public.home_hero_slots TO authenticated;
GRANT INSERT ON public.home_hero_slots TO authenticated;
GRANT SELECT ON public.admin_activity_log TO authenticated;

REVOKE ALL ON FUNCTION public.is_editor() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.can_manage_catalog() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.can_manage_users() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.record_admin_activity(public.admin_activity_action, text, uuid, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_editor() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.can_manage_catalog() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.can_manage_users() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_admin_activity(public.admin_activity_action, text, uuid, jsonb) TO authenticated;
