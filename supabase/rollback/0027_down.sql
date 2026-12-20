drop function if exists rafiq.mark_parent_notification_read(uuid);
drop function if exists rafiq.my_parent_notifications(integer);

drop trigger if exists student_accounts_sync_bot on rafiq.student_accounts;
drop function if exists rafiq.sync_class_students_from_student();
drop trigger if exists teacher_classes_sync_bot on rafiq.teacher_classes;
drop function if exists rafiq.sync_classes_from_teacher_classes();

drop table if exists rafiq.parent_notifications;
drop table if exists rafiq.student_grades;
drop table if exists rafiq.attendance_records;
drop table if exists rafiq.teacher_bot_auth;
drop table if exists rafiq.class_students;
drop table if exists rafiq.classes;
