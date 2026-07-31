-- Hardening: ensure trigger helper is not callable as a normal RPC by clients.
REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.set_updated_at() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.enforce_listing_detail_type() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.enforce_listing_type_change() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.enforce_listing_category_type() FROM PUBLIC;

-- Document grants on is_admin (idempotent)
REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin() TO anon, authenticated;
