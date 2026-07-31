-- Local/dev seed ONLY. Do not run against production.
-- All slugs prefixed with demo- for easy cleanup.
-- Does NOT create auth users or promote admins.

BEGIN;

INSERT INTO public.categories (id, slug, name, listing_type, sort_order, is_active)
VALUES
  ('11111111-1111-1111-1111-111111111101', 'demo-tratores', 'Tratores (demo)', 'machine', 1, true),
  ('11111111-1111-1111-1111-111111111102', 'demo-implementos', 'Implementos (demo)', 'machine', 2, true),
  ('11111111-1111-1111-1111-111111111103', 'demo-fazendas', 'Fazendas (demo)', 'rural_property', 1, true),
  ('11111111-1111-1111-1111-111111111104', 'demo-sitios', 'Sítios (demo)', 'rural_property', 2, true)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.brands (id, slug, name, is_active)
VALUES
  ('22222222-2222-2222-2222-222222222201', 'demo-john-deere', 'John Deere (demo)', true),
  ('22222222-2222-2222-2222-222222222202', 'demo-massey-ferguson', 'Massey Ferguson (demo)', true),
  ('22222222-2222-2222-2222-222222222203', 'demo-new-holland', 'New Holland (demo)', true)
ON CONFLICT (slug) DO NOTHING;

-- Machine 1 published available
INSERT INTO public.listings (
  id, listing_type, title, slug, description, price_cents, city, state,
  publication_status, commercial_status, is_featured, category_id, published_at
) VALUES (
  '33333333-3333-3333-3333-333333333301',
  'machine',
  '[DEMO] Trator fictício 110 cv',
  'demo-trator-ficticio-110cv',
  'Registro fictício para desenvolvimento local. Não representa estoque real.',
  25000000,
  'Teresina',
  'PI',
  'published',
  'available',
  true,
  '11111111-1111-1111-1111-111111111101',
  timezone('utc', now())
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.machine_details (
  listing_id, brand_id, model, year, usage_hours, power_hp, traction, condition, extra_specs
) VALUES (
  '33333333-3333-3333-3333-333333333301',
  '22222222-2222-2222-2222-222222222201',
  'DEMO-110',
  2018,
  4200,
  110,
  '4x4',
  'refurbished',
  '{"seed": true, "note": "fictional"}'::jsonb
) ON CONFLICT (listing_id) DO NOTHING;

-- Machine 2 published reserved
INSERT INTO public.listings (
  id, listing_type, title, slug, description, price_cents, city, state,
  publication_status, commercial_status, is_featured, category_id, published_at
) VALUES (
  '33333333-3333-3333-3333-333333333302',
  'machine',
  '[DEMO] Implemento fictício grade',
  'demo-implemento-ficticio-grade',
  'Registro fictício para desenvolvimento local.',
  NULL,
  'Parnaíba',
  'PI',
  'published',
  'reserved',
  false,
  '11111111-1111-1111-1111-111111111102',
  timezone('utc', now())
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.machine_details (
  listing_id, brand_id, model, year, usage_hours, power_hp, traction, condition, extra_specs
) VALUES (
  '33333333-3333-3333-3333-333333333302',
  '22222222-2222-2222-2222-222222222202',
  'DEMO-GRADE',
  2015,
  NULL,
  NULL,
  'unknown',
  'used',
  '{"seed": true}'::jsonb
) ON CONFLICT (listing_id) DO NOTHING;

-- Rural 1 published available
INSERT INTO public.listings (
  id, listing_type, title, slug, description, price_cents, city, state,
  publication_status, commercial_status, is_featured, category_id, published_at
) VALUES (
  '44444444-4444-4444-4444-444444444401',
  'rural_property',
  '[DEMO] Fazenda fictícia 120 ha',
  'demo-fazenda-ficticia-120ha',
  'Registro fictício para desenvolvimento local. CRECI 0000/UF — Demonstração.',
  150000000,
  'Oeiras',
  'PI',
  'published',
  'available',
  true,
  '11111111-1111-1111-1111-111111111103',
  timezone('utc', now())
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.rural_property_details (
  listing_id, property_type, area_hectares, has_water, has_energy, improvements,
  distance_to_city_km, region_label, extra_features
) VALUES (
  '44444444-4444-4444-4444-444444444401',
  'farm',
  120.00,
  true,
  true,
  'Benfeitorias fictícias para seed.',
  25,
  'Centro-Sul PI',
  '{"seed": true}'::jsonb
) ON CONFLICT (listing_id) DO NOTHING;

-- Rural 2 draft (must NOT be publicly readable)
INSERT INTO public.listings (
  id, listing_type, title, slug, description, price_cents, city, state,
  publication_status, commercial_status, is_featured, category_id, published_at
) VALUES (
  '44444444-4444-4444-4444-444444444402',
  'rural_property',
  '[DEMO] Sítio rascunho fictício',
  'demo-sitio-rascunho-ficticio',
  'Draft fictício — não deve aparecer publicamente.',
  80000000,
  'Picos',
  'PI',
  'draft',
  'available',
  false,
  '11111111-1111-1111-1111-111111111104',
  NULL
) ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.rural_property_details (
  listing_id, property_type, area_hectares, has_water, has_energy, improvements,
  distance_to_city_km, region_label, extra_features
) VALUES (
  '44444444-4444-4444-4444-444444444402',
  'homestead',
  12.50,
  true,
  false,
  '',
  8,
  NULL,
  '{"seed": true, "draft": true}'::jsonb
) ON CONFLICT (listing_id) DO NOTHING;

-- Photos metadata only (no binary upload in seed)
INSERT INTO public.listing_photos (id, listing_id, storage_path, position, is_cover, alt_text)
VALUES
  (
    '55555555-5555-5555-5555-555555555501',
    '33333333-3333-3333-3333-333333333301',
    '33333333-3333-3333-3333-333333333301/00000000-0000-4000-8000-000000000001.webp',
    0,
    true,
    'Foto fictícia de capa — trator demo'
  ),
  (
    '55555555-5555-5555-5555-555555555502',
    '44444444-4444-4444-4444-444444444401',
    '44444444-4444-4444-4444-444444444401/00000000-0000-4000-8000-000000000002.webp',
    0,
    true,
    'Foto fictícia de capa — fazenda demo'
  )
ON CONFLICT (storage_path) DO NOTHING;

COMMIT;
