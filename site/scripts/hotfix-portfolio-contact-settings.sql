-- Portfolio sanitization: replace identifiable contact defaults in remote DB.
-- Run in Supabase SQL Editor (project piaui-catalogo-dev).
-- Does NOT drop tables or listings — only contact identity fields.

UPDATE public.contact_settings
SET whatsapp_digits = '5500000000000',
    updated_at = timezone('utc', now())
WHERE true;

-- Optional: strip listing-level WhatsApp overrides that look like real BR mobiles
UPDATE public.listings
SET contact_override_whatsapp_digits = NULL
WHERE contact_override_whatsapp_digits IS NOT NULL
  AND contact_override_whatsapp_digits NOT IN ('5500000000000', '5500000000001');

SELECT whatsapp_digits, updated_at FROM public.contact_settings LIMIT 5;
SELECT count(*) AS listings_with_override
FROM public.listings
WHERE contact_override_whatsapp_digits IS NOT NULL;
