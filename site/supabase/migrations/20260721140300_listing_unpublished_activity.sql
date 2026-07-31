-- Block 3: explicit lifecycle audit action for published -> draft.
ALTER TYPE public.admin_activity_action ADD VALUE IF NOT EXISTS 'listing_unpublished';
