-- 005: Storage bucket listing-images
-- Path convention: {listing_id}/{uuid}.{ext}
-- Max size / MIME enforced in future Server Actions (5 MB; jpeg/png/webp).
-- Draft strategy: objects under a draft listing are NOT publicly readable;
-- only is_admin() or published listing folder may be selected.

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'listing-images',
  'listing-images',
  false,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE
SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Public/authenticated read only when the first path folder is a published listing id
DROP POLICY IF EXISTS listing_images_select_published_or_admin ON storage.objects;
CREATE POLICY listing_images_select_published_or_admin
  ON storage.objects FOR SELECT
  TO anon, authenticated
  USING (
    bucket_id = 'listing-images'
    AND (
      public.is_admin()
      OR (
        (storage.foldername(name))[1] IS NOT NULL
        AND public.is_published_listing(((storage.foldername(name))[1])::uuid)
      )
    )
  );

DROP POLICY IF EXISTS listing_images_insert_admin ON storage.objects;
CREATE POLICY listing_images_insert_admin
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'listing-images'
    AND public.is_admin()
  );

DROP POLICY IF EXISTS listing_images_update_admin ON storage.objects;
CREATE POLICY listing_images_update_admin
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'listing-images' AND public.is_admin())
  WITH CHECK (bucket_id = 'listing-images' AND public.is_admin());

DROP POLICY IF EXISTS listing_images_delete_admin ON storage.objects;
CREATE POLICY listing_images_delete_admin
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'listing-images' AND public.is_admin());
