-- Status query differences (app-layer filters). Run after seed.
-- NOT EXECUTED without local Supabase.
--
-- Catalog: published + (available|reserved)
-- Detail:  published (includes sold)
-- Sitemap: published + (available|reserved)  -- exclude sold

-- Expect: demo machines/rural available|reserved appear
-- SELECT slug, commercial_status FROM listings
-- WHERE publication_status = 'published'
--   AND commercial_status IN ('available', 'reserved');

-- Expect: sold published would appear here if present (detail)
-- SELECT slug FROM listings WHERE publication_status = 'published';

-- Expect: draft seed absent from both
-- SELECT count(*) FROM listings WHERE slug = 'demo-sitio-rascunho-ficticio'
--   AND publication_status = 'published'; -- 0

-- Integrity constraints (EXPECT errors):
-- INSERT machine_details for a rural listing_id;
-- INSERT rural_property_details for a machine listing_id;
-- INSERT listing with price_cents = -1;
-- INSERT duplicate slug;
-- INSERT two covers for same listing_id;
-- INSERT two photos same (listing_id, position);
