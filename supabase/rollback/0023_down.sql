-- Rafiq · rollback for 0023 (orphan accounts: claim and admin rescue).
--
-- Drops the three public functions and the helpers they use. Nothing is deleted:
-- every parent, teacher and student row the links created stays exactly as it is,
-- so a person linked by this migration keeps signing in normally afterwards.
-- rafiq.orphan_links is left in place on purpose — it is the only record of who
-- linked which identity, and an empty table costs nothing.

drop function if exists rafiq.claim_platform_account(text, text, uuid);
drop function if exists rafiq.admin_link_orphan_account(uuid, text, text, uuid, uuid);
drop function if exists rafiq.admin_orphan_accounts();

drop function if exists rafiq.orphan_insert_account(uuid, text, text, text, uuid, uuid, text);
drop function if exists rafiq.orphan_invite_code();
drop function if exists rafiq.orphan_email_taken(text, uuid);
drop function if exists rafiq.orphan_linked_role(uuid);
