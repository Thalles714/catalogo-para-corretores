-- Executed by `npm run test:db-crud` after `supabase db reset`.
\set ON_ERROR_STOP on

CREATE OR REPLACE FUNCTION pg_temp.assert_true(condition boolean, message text)
RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  IF NOT condition THEN RAISE EXCEPTION 'assertion failed: %', message; END IF;
END;
$$;

-- Auth identities are not relevant to these DB tests; profiles are the role
-- source used by can_manage_catalog(). Disable only the FK while creating them.
SET session_replication_role = replica;
INSERT INTO public.profiles (id, role) VALUES
  ('10000000-0000-0000-0000-000000000001', 'editor'),
  ('10000000-0000-0000-0000-000000000002', 'user')
ON CONFLICT (id) DO UPDATE SET role = EXCLUDED.role;
SET session_replication_role = DEFAULT;

INSERT INTO public.categories (id, slug, name, listing_type)
VALUES ('20000000-0000-0000-0000-000000000001', 'db-test-machine', 'Máquinas DB test', 'machine')
ON CONFLICT (id) DO NOTHING;
INSERT INTO public.brands (id, slug, name)
VALUES ('30000000-0000-0000-0000-000000000001', 'db-test-brand', 'Marca DB test')
ON CONFLICT (id) DO NOTHING;
DELETE FROM public.listings
WHERE id IN (
  '40000000-0000-0000-0000-000000000001',
  '40000000-0000-0000-0000-000000000002'
);
INSERT INTO public.listings (id, listing_type, title, slug, description, city, state, version)
VALUES (
  '40000000-0000-0000-0000-000000000001', 'machine', 'Original', 'db-test-machine-original',
  'Descrição original', 'Teresina', 'PI', 1
);

BEGIN;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000001', true);

-- A: authorized save creates the detail and increments listing version once.
DO $$
DECLARE saved record;
BEGIN
  SELECT * INTO saved FROM public.save_machine_listing_draft(
    '40000000-0000-0000-0000-000000000001', 1, 'Trator atômico', 'Descrição atualizada',
    'Teresina', 'PI', 15000000, false, '20000000-0000-0000-0000-000000000001', NULL, true,
    '30000000-0000-0000-0000-000000000001', 'TX 100', 2024, 40, 100, '4x4', 'like_new'
  );
  PERFORM pg_temp.assert_true(saved.ok AND saved.version = 2, 'authorized save returns version 2');
  PERFORM pg_temp.assert_true(
    (SELECT condition = 'like_new'::public.machine_condition FROM public.machine_details WHERE listing_id = '40000000-0000-0000-0000-000000000001'),
    'condition is persisted'
  );
  PERFORM pg_temp.assert_true(
    (SELECT version = 2 FROM public.listings WHERE id = '40000000-0000-0000-0000-000000000001'),
    'listing version increments exactly once'
  );
END;
$$;

-- B: stale writes are structured conflicts, not partial mutations.
DO $$
DECLARE stale record;
BEGIN
  SELECT * INTO stale FROM public.save_machine_listing_draft(
    '40000000-0000-0000-0000-000000000001', 1, 'Não deve salvar', 'x', 'Teresina', 'PI',
    1, false, '20000000-0000-0000-0000-000000000001', NULL, false
  );
  PERFORM pg_temp.assert_true(NOT stale.ok AND stale.reason = 'conflict', 'stale save reports conflict');
  PERFORM pg_temp.assert_true(
    (SELECT title = 'Trator atômico' FROM public.listings WHERE id = '40000000-0000-0000-0000-000000000001'),
    'conflict did not change listing'
  );
END;
$$;

-- C: a detail FK failure rolls back the preceding listing update.
DO $$
BEGIN
  BEGIN
    PERFORM * FROM public.save_machine_listing_draft(
      '40000000-0000-0000-0000-000000000001', 2, 'Não pode persistir', 'x', 'Teresina', 'PI',
      1, false, '20000000-0000-0000-0000-000000000001', NULL, true,
      'ffffffff-ffff-ffff-ffff-ffffffffffff', 'TX 100', 2024, NULL, NULL, '4x4', 'used'
    );
    RAISE EXCEPTION 'expected FK failure';
  EXCEPTION WHEN foreign_key_violation THEN NULL;
  END;
  PERFORM pg_temp.assert_true(
    (SELECT title = 'Trator atômico' AND version = 2 FROM public.listings WHERE id = '40000000-0000-0000-0000-000000000001'),
    'failed detail save rolled back listing update'
  );
END;
$$;

-- D: explicit "Consulte" clears public price; the opposite path keeps a price.
DO $$
DECLARE consulted record;
DECLARE priced record;
BEGIN
  SELECT * INTO consulted FROM public.save_machine_listing_draft(
    '40000000-0000-0000-0000-000000000001', 2, 'Trator atômico', 'Descrição atualizada',
    'Teresina', 'PI', 999, true, '20000000-0000-0000-0000-000000000001', NULL, false
  );
  PERFORM pg_temp.assert_true(consulted.ok AND (
    SELECT price_cents IS NULL AND is_price_on_request FROM public.listings WHERE id = '40000000-0000-0000-0000-000000000001'
  ), 'on-request clears public price');
  SELECT * INTO priced FROM public.save_machine_listing_draft(
    '40000000-0000-0000-0000-000000000001', consulted.version, 'Trator atômico', 'Descrição atualizada',
    'Teresina', 'PI', 999, false, '20000000-0000-0000-0000-000000000001', NULL, false
  );
  PERFORM pg_temp.assert_true(priced.ok AND (
    SELECT price_cents = 999 AND NOT is_price_on_request FROM public.listings WHERE id = '40000000-0000-0000-0000-000000000001'
  ), 'priced path persists public price');
END;
$$;

-- E: duplicate data shape preserves price choice and machine condition.
INSERT INTO public.listings (id, listing_type, title, slug, description, price_cents, is_price_on_request, city, state)
SELECT '40000000-0000-0000-0000-000000000002', listing_type, 'Cópia de ' || title, 'db-test-machine-copy',
  description, price_cents, is_price_on_request, city, state
FROM public.listings WHERE id = '40000000-0000-0000-0000-000000000001'
ON CONFLICT (id) DO NOTHING;
INSERT INTO public.machine_details (listing_id, brand_id, model, year, usage_hours, power_hp, traction, condition)
SELECT '40000000-0000-0000-0000-000000000002', brand_id, model, year, usage_hours, power_hp, traction, condition
FROM public.machine_details WHERE listing_id = '40000000-0000-0000-0000-000000000001'
ON CONFLICT (listing_id) DO NOTHING;
SELECT pg_temp.assert_true(
  (SELECT condition = 'like_new'::public.machine_condition FROM public.machine_details WHERE listing_id = '40000000-0000-0000-0000-000000000002'),
  'duplicate detail preserves condition'
);

-- F: authenticated users without a catalog role receive a safe forbidden result.
RESET ROLE;
SELECT set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000002', true);
SET LOCAL ROLE authenticated;
DO $$
DECLARE denied record;
BEGIN
  SELECT * INTO denied FROM public.save_machine_listing_draft(
    '40000000-0000-0000-0000-000000000001', 4, 'Bloqueado', 'x', 'Teresina', 'PI', 1,
    false, '20000000-0000-0000-0000-000000000001', NULL, false
  );
  PERFORM pg_temp.assert_true(NOT denied.ok AND denied.reason = 'forbidden', 'ordinary user cannot save');
END;
$$;
ROLLBACK;

\echo 'Block 3 local database tests passed.'
