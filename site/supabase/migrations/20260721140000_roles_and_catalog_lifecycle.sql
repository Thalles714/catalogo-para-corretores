-- Part 5.2 / Block 2: introduce the editor role in its own transaction.
--
-- PostgreSQL prohibits using a newly added enum value before this migration
-- commits, so all role-dependent functions are in the immediately following
-- migration.
ALTER TYPE public.user_role ADD VALUE IF NOT EXISTS 'editor' AFTER 'admin';
