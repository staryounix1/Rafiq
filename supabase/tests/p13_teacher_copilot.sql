-- Rafiq · P13 regression: teacher copilot schema, sync triggers and parent RPCs (0027).
--
-- Runs after p12_child_next_lesson.sql.

\set ON_ERROR_STOP on

create or replace function p13_assert(p_ok boolean, p_msg text)
returns void
language plpgsql
as $$
begin
  if p_ok is not true then
    raise exception 'FAILED: %', p_msg;
  end if;
  raise notice 'ok: %', p_msg;
end $$;

create or replace function p13_error(p_sql text)
returns text
language plpgsql
as $$
begin
  execute p_sql;
  return 'none';
exception when others then
  return sqlstate || ':' || sqlerrm;
end $$;

create or replace function p13_as(p_uid uuid)
returns void
language sql
as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, false);
$$;

do $$
declare
  v_teacher_auth uuid := 'd1000000-0000-0000-0000-0000000000a1';
  v_parent1_auth uuid := 'd1000000-0000-0000-0000-0000000000a2';
  v_parent2_auth uuid := 'd1000000-0000-0000-0000-0000000000a3';
  v_teacher uuid := 'd1000000-0000-0000-0000-0000000000b1';
  v_parent1 uuid := 'd1000000-0000-0000-0000-0000000000b2';
  v_parent2 uuid := 'd1000000-0000-0000-0000-0000000000b3';
  v_year uuid := 'd1000000-0000-0000-0000-0000000000c1';
  v_level uuid := 'd1000000-0000-0000-0000-0000000000c2';
  v_class uuid := 'd1000000-0000-0000-0000-0000000000d1';
  v_class2 uuid := 'd1000000-0000-0000-0000-0000000000d2';
  v_student1 uuid := 'd1000000-0000-0000-0000-0000000000e1';
  v_student2 uuid := 'd1000000-0000-0000-0000-0000000000e2';
  v_other_student uuid := 'd1000000-0000-0000-0000-0000000000e3';
  v_notif_own uuid := 'd1000000-0000-0000-0000-0000000000f1';
  v_notif_other uuid := 'd1000000-0000-0000-0000-0000000000f2';
  v_notif_grade uuid := 'd1000000-0000-0000-0000-0000000000f3';
  v_row record;
  v_count int;
  v_text text;
begin
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password,
                          email_confirmed_at, created_at, updated_at,
                          raw_app_meta_data, raw_user_meta_data,
                          is_sso_user, is_anonymous, deleted_at)
  values
    ('00000000-0000-0000-0000-000000000000', v_teacher_auth, 'authenticated', 'authenticated',
     'p13-teacher@rafiq.test', null, now(), now(), now(), '{}'::jsonb, '{}'::jsonb, false, false, null),
    ('00000000-0000-0000-0000-000000000000', v_parent1_auth, 'authenticated', 'authenticated',
     'p13-parent1@rafiq.test', null, now(), now(), now(), '{}'::jsonb, '{}'::jsonb, false, false, null),
    ('00000000-0000-0000-0000-000000000000', v_parent2_auth, 'authenticated', 'authenticated',
     'p13-parent2@rafiq.test', null, now(), now(), now(), '{}'::jsonb, '{}'::jsonb, false, false, null)
  on conflict (id) do nothing;

  insert into rafiq.parent_accounts (id, auth_user_id, full_name, email, status)
  values
    (v_parent1, v_parent1_auth, 'والد أنوار', 'p13-home1@rafiq.test', 'active'),
    (v_parent2, v_parent2_auth, 'والد أناس', 'p13-home2@rafiq.test', 'active')
  on conflict (id) do nothing;

  insert into rafiq.academic_years (id, name, active, sort)
  values (v_year, 'موسم اختبار 0027', true, 99) on conflict (id) do nothing;

  insert into rafiq.levels (id, year_id, name, stage, active, sort)
  values (v_level, v_year, 'الأولى إعدادي اختبار', 'إعدادي', true, 1)
  on conflict (id) do nothing;

  insert into rafiq.teacher_accounts (id, auth_user_id, full_name, email, status)
  values (v_teacher, v_teacher_auth, 'أستاذ اختبار 0027', 'p13-teacher-account@rafiq.test', 'active')
  on conflict (id) do nothing;

  insert into rafiq.teacher_classes (id, teacher_id, name, level_id)
  values
    (v_class, v_teacher, 'الأولى إعدادي 1 اختبار', v_level),
    (v_class2, v_teacher, 'الأولى إعدادي 2 اختبار', v_level)
  on conflict (id) do nothing;

  perform p13_assert(
    exists (select 1 from rafiq.classes where id = v_class and name = 'الأولى إعدادي 1 اختبار'),
    'teacher_classes insert is mirrored into classes'
  );

  insert into rafiq.student_accounts (id, parent_id, full_name, level_id, invite_code, status)
  values
    (v_student1, v_parent1, 'أنوار العمراني', v_level, 'P13S1', 'active'),
    (v_student2, v_parent1, 'أناس العمراني', v_level, 'P13S2', 'active'),
    (v_other_student, v_parent2, 'طفل آخر', v_level, 'P13S3', 'active')
  on conflict (id) do nothing;

  select count(*) into v_count from rafiq.class_students where class_id = v_class;
  perform p13_assert(v_count = 3, 'new level students are enrolled in every class of that level');
  select count(*) into v_count from rafiq.class_students where class_id = v_class2;
  perform p13_assert(v_count = 3, 'the second class receives the same level students');

  update rafiq.student_accounts set full_name = 'أنوار العمراني المحدث' where id = v_student1;
  perform p13_assert(
    exists (select 1 from rafiq.class_students where class_id = v_class and student_id = v_student1
            and student_name = 'أنوار العمراني المحدث'),
    'renaming a student updates class_students.student_name'
  );

  insert into rafiq.teacher_bot_auth (teacher_id, telegram_chat_id, teacher_name, assigned_class_ids)
  values (v_teacher_auth, 900000000000000001, 'أستاذ اختبار 0027', array[v_class]);

  select * into v_row from rafiq.teacher_bot_auth where telegram_chat_id = 900000000000000001;
  perform p13_assert(v_row.is_active is true, 'teacher_bot_auth is active by default');
  perform p13_assert(v_row.assigned_class_ids = array[v_class], 'assigned_class_ids keeps its class');
  perform p13_assert(
    p13_error($q$insert into rafiq.teacher_bot_auth (teacher_id, telegram_chat_id) values
      ('d1000000-0000-0000-0000-0000000000a1', 900000000000000001)$q$) like '23505:%',
    'telegram_chat_id is unique'
  );

  insert into rafiq.attendance_records (class_id, student_id, date, session_period, status, recorded_by)
  values
    (v_class, v_student1, '2026-12-20', 'الحصة الثانية', 'absent', v_teacher_auth),
    (v_class, v_student2, '2026-12-20', 'الحصة الثانية', 'absent', v_teacher_auth)
  on conflict (class_id, student_id, date, session_period) do update set status = excluded.status;

  insert into rafiq.attendance_records (class_id, student_id, date, session_period, status, recorded_by)
  values (v_class, v_student1, '2026-12-20', 'الحصة الثانية', 'late', v_teacher_auth)
  on conflict (class_id, student_id, date, session_period) do update set status = excluded.status;

  select count(*) into v_count from rafiq.attendance_records
  where class_id = v_class and student_id = v_student1 and session_period = 'الحصة الثانية';
  perform p13_assert(v_count = 1, 'attendance upsert keeps one row per student, date and session');
  perform p13_assert(
    (select status from rafiq.attendance_records where class_id = v_class and student_id = v_student1) = 'late',
    'attendance upsert replaces the status'
  );
  perform p13_assert(
    p13_error($q$insert into rafiq.attendance_records (class_id, student_id, date, session_period, status, recorded_by)
      values ('d1000000-0000-0000-0000-0000000000d1', 'd1000000-0000-0000-0000-0000000000e1',
              '2026-12-21', 'الحصة 1', 'unknown', 'd1000000-0000-0000-0000-0000000000a1')$q$) like '23514:%',
    'attendance status rejects unknown values'
  );

  insert into rafiq.student_grades (class_id, student_id, subject, assessment_title, score, max_score, date, recorded_by)
  values
    (v_class, v_student1, 'الرياضيات', 'الفرض الأول', 17.5, 20, '2026-12-20', v_teacher_auth),
    (v_class, v_student2, 'الرياضيات', 'الفرض الأول', 14, 20, '2026-12-20', v_teacher_auth)
  on conflict (class_id, student_id, assessment_title, date) do update
  set score = excluded.score, max_score = excluded.max_score;

  insert into rafiq.student_grades (class_id, student_id, subject, assessment_title, score, max_score, date, recorded_by)
  values (v_class, v_student1, 'الرياضيات', 'الفرض الأول', 18, 20, '2026-12-20', v_teacher_auth)
  on conflict (class_id, student_id, assessment_title, date) do update
  set score = excluded.score, max_score = excluded.max_score;

  select count(*) into v_count from rafiq.student_grades
  where class_id = v_class and assessment_title = 'الفرض الأول';
  perform p13_assert(v_count = 2, 'grade upsert keeps one row per student and assessment');
  perform p13_assert(
    (select score from rafiq.student_grades where student_id = v_student1 and assessment_title = 'الفرض الأول') = 18,
    'grade upsert replaces the score'
  );

  insert into rafiq.parent_notifications (id, parent_id, student_id, type, title, body)
  values
    (v_notif_own, v_parent1, v_student1, 'attendance_alert', 'تنبيه غياب: أنوار العمراني',
     'تم تسجيل غياب ابنكم عن الحصة الثانية بتاريخ اليوم.'),
    (v_notif_grade, v_parent1, v_student2, 'grade_alert', 'تنبيه نقطة: أناس العمراني',
     'حصل ابنكم على 14/20 في الفرض الأول.'),
    (v_notif_other, v_parent2, v_other_student, 'grade_alert', 'تنبيه نقطة: طفل آخر',
     'حصل ابنكم على 12/20 في الفرض الأول.');

  perform p13_assert(
    p13_error($q$insert into rafiq.parent_notifications (parent_id, student_id, type, title, body)
      values ('d1000000-0000-0000-0000-0000000000b2', 'd1000000-0000-0000-0000-0000000000e1',
              'unknown_type', 'عنوان', 'نص')$q$) like '23514:%',
    'parent_notifications type rejects unknown values'
  );

  perform p13_assert(
    not has_function_privilege('anon', 'rafiq.my_parent_notifications(integer)', 'execute'),
    'anon cannot read parent notifications'
  );
  perform p13_assert(
    has_function_privilege('authenticated', 'rafiq.my_parent_notifications(integer)', 'execute'),
    'signed-in parents can call my_parent_notifications'
  );
  perform p13_assert(
    not has_table_privilege('authenticated', 'rafiq.parent_notifications', 'select'),
    'authenticated users cannot bypass the parent RPC with direct selects'
  );

  perform p13_as(v_parent1_auth);
  select count(*) into v_count from rafiq.my_parent_notifications(30);
  perform p13_assert(v_count = 2, 'parent 1 sees only their own two alerts');
  select * into v_row from rafiq.my_parent_notifications(30)
  where id = v_notif_own;
  perform p13_assert(v_row.type = 'attendance_alert', 'the alert type comes through');
  perform p13_assert(v_row.title = 'تنبيه غياب: أنوار العمراني', 'the alert title comes through');
  perform p13_assert(v_row.body like 'تم تسجيل غياب ابنكم%', 'the alert body comes through');
  perform p13_assert(v_row.student_name = 'أنوار العمراني المحدث', 'the child name comes from the student account');
  perform p13_assert(v_row.is_read is false, 'new alerts start unread');

  perform p13_assert(rafiq.mark_parent_notification_read(v_notif_own) is true, 'a parent can mark their alert read');
  perform p13_assert(
    (select is_read from rafiq.parent_notifications where id = v_notif_own) is true,
    'marking read persists'
  );
  perform p13_assert(
    rafiq.mark_parent_notification_read(v_notif_other) is false,
    'a parent cannot mark another family’s alert read'
  );

  perform p13_as(v_parent2_auth);
  select count(*) into v_count from rafiq.my_parent_notifications(30);
  perform p13_assert(v_count = 1, 'parent 2 sees only their own alert');

  perform p13_as(v_teacher_auth);
  select count(*) into v_count from rafiq.my_parent_notifications(30);
  perform p13_assert(v_count = 0, 'a signed-in non-parent sees no alerts');

  raise notice 'P13 teacher copilot tests passed';
end $$;
