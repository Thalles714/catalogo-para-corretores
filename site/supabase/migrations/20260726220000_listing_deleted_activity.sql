-- Enum value for hard-delete audit (must commit before delete_listing uses it).

ALTER TYPE public.admin_activity_action
  ADD VALUE IF NOT EXISTS 'listing_deleted';
