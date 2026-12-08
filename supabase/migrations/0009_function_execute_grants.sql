-- Rafiq · Execute privileges for internal helper functions
-- Closes two security-definer functions that still carried the implicit
-- PUBLIC execute grant. No behaviour changes for the app.

-- ---------------------------------------------------------------------------
-- 1. rafiq.actor_email()
-- Called only from security-definer functions in this schema:
-- save_app_setting, restore_app_setting, create_backup, restore_backup.
-- Those run as the function owner, which keeps execute implicitly, so no
-- API role needs a direct grant. No client calls it (no rpc in app/ or lib/).
-- ---------------------------------------------------------------------------
revoke all on function rafiq.actor_email() from public;
revoke all on function rafiq.actor_email() from anon;
revoke all on function rafiq.actor_email() from authenticated;
revoke all on function rafiq.actor_email() from service_role;

-- ---------------------------------------------------------------------------
-- 2. rafiq.log_admin_action()
-- Trigger-only: every audit trigger created in 0005 and 0006 runs it
-- (for each row execute function). Trigger firing does not check EXECUTE on
-- the function, so admin writes keep auditing. Nothing calls it directly.
-- ---------------------------------------------------------------------------
revoke all on function rafiq.log_admin_action() from public;
revoke all on function rafiq.log_admin_action() from anon;
revoke all on function rafiq.log_admin_action() from authenticated;
revoke all on function rafiq.log_admin_action() from service_role;
