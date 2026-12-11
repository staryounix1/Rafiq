-- Rafiq · 0017: rafiq.profiles keeps an updated_at stamp.
--
-- The generic *_touch trigger (0001_admin_content.sql:213) assigns
-- new.updated_at on every UPDATE, but profiles was created without that column
-- (0001_admin_content.sql:7-16), so every UPDATE raised 42703
-- ("record \"new\" has no field \"updated_at\"") and these paths failed:
--   • rafiq.record_admin_login()   — called at the end of the admin gate flow
--   • must_change_password = false — set after a forced password change
--   • any admin edit of a profile row
--
-- profiles is the only table with a _touch trigger and no updated_at.

alter table rafiq.profiles
  add column if not exists updated_at timestamptz;

update rafiq.profiles
   set updated_at = created_at
 where updated_at is null;

alter table rafiq.profiles
  alter column updated_at set default now(),
  alter column updated_at set not null;
