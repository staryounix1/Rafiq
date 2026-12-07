-- Closing a client error from the security page needs UPDATE; RLS still limits
-- the row to the super admin.
grant update on rafiq.app_errors to authenticated;

-- Remove the smoke rows created while verifying the admin paths.
delete from rafiq.app_errors where source in ('smoke', 'admin-check');
delete from rafiq.maintenance_messages where title = 'فحص';
delete from rafiq.app_versions where version = '9.9.9';
delete from rafiq.backups where label like 'فحص%';
delete from rafiq.lesson_progress where student_key = '482913';
delete from rafiq.usage_events where event = 'app_open' and created_at > now() - interval '1 day';
