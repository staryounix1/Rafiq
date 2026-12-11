-- Rafiq · rollback for 0017 (profiles.updated_at).
--
-- Restores the 0001 shape. The profiles_touch trigger stays in place, so an
-- UPDATE on rafiq.profiles fails again with 42703 after this rollback.

alter table rafiq.profiles drop column if exists updated_at;
