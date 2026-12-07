-- Rafiq · Super Admin part 2
-- Lesson experience settings, platform accounts, teacher platform monitoring,
-- notifications. Everything is admin-only by default; learner-facing data is
-- exposed through narrow views and security-definer functions.

-- ---------------------------------------------------------------------------
-- 1. Interactive lesson experience
-- ---------------------------------------------------------------------------
create table if not exists rafiq.lesson_experience (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid unique references rafiq.lessons(id) on delete cascade,
  stages jsonb not null default '[
    {"key":"explain","label":"عرض الشرح","enabled":true},
    {"key":"examples","label":"الأمثلة التوضيحية","enabled":true},
    {"key":"practice","label":"أسئلة التجربة","enabled":true},
    {"key":"answer","label":"استقبال الإجابة","enabled":true},
    {"key":"feedback","label":"التصحيح","enabled":true},
    {"key":"explain_error","label":"شرح سبب الخطأ","enabled":true},
    {"key":"retry","label":"محاولة جديدة","enabled":true},
    {"key":"final_test","label":"الاختبار النهائي","enabled":true},
    {"key":"result","label":"النتيجة والتقدم","enabled":true}
  ]'::jsonb,
  question_count int not null default 4 check (question_count between 1 and 30),
  question_types jsonb not null default '["mcq","short"]'::jsonb,
  difficulties jsonb not null default '["easy","medium"]'::jsonb,
  max_attempts int not null default 2 check (max_attempts between 1 and 10),
  feedback_timing text not null default 'immediate'
    check (feedback_timing in ('immediate', 'after_stage', 'after_lesson')),
  show_hints boolean not null default true,
  points_correct int not null default 10 check (points_correct between 0 and 1000),
  points_attempt_penalty int not null default 3 check (points_attempt_penalty between 0 and 1000),
  pass_percent int not null default 60 check (pass_percent between 0 and 100),
  gate jsonb not null default '{"require_correct_to_advance":false,"require_attempt_before_next":true}'::jsonb,
  encouragement jsonb not null default '["أحسنت! واصل التقدم","محاولة جيدة، جرّب مرة أخرى","أنت قادر على ذلك!"]'::jsonb,
  active boolean not null default true,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists lesson_experience_default_key
  on rafiq.lesson_experience ((true)) where lesson_id is null;

create index if not exists lesson_experience_lesson_idx on rafiq.lesson_experience(lesson_id);

create table if not exists rafiq.lesson_progress (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references rafiq.lessons(id) on delete cascade,
  student_key text not null,
  student_name text,
  stage text not null default 'result',
  score int not null default 0,
  max_score int not null default 0,
  passed boolean not null default false,
  attempts int not null default 1,
  answers jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (lesson_id, student_key)
);

create index if not exists lesson_progress_lesson_idx on rafiq.lesson_progress(lesson_id, updated_at desc);

-- ---------------------------------------------------------------------------
-- 2. Accounts: parents, children, teachers, roles, reports, support
-- ---------------------------------------------------------------------------
create table if not exists rafiq.parent_accounts (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid references auth.users(id) on delete set null,
  full_name text not null,
  email text not null unique,
  phone text,
  city text,
  status text not null default 'active' check (status in ('active', 'suspended')),
  children_limit int not null default 4,
  notes text,
  last_active_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists rafiq.student_accounts (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid references rafiq.parent_accounts(id) on delete set null,
  full_name text not null,
  level_id uuid references rafiq.levels(id) on delete set null,
  invite_code text not null unique,
  status text not null default 'active' check (status in ('active', 'suspended')),
  linked_at timestamptz default now(),
  points int not null default 0,
  last_active_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists student_parent_idx on rafiq.student_accounts(parent_id);

create table if not exists rafiq.teacher_accounts (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid references auth.users(id) on delete set null,
  full_name text not null,
  email text not null unique,
  phone text,
  school text,
  main_subject text,
  status text not null default 'active' check (status in ('active', 'suspended', 'pending')),
  role_key text,
  permissions jsonb not null default '["classes","attendance","grades","reports"]'::jsonb,
  notes text,
  last_active_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists rafiq.roles (
  id uuid primary key default gen_random_uuid(),
  key text not null unique,
  label text not null,
  description text,
  scope text not null default 'teacher' check (scope in ('teacher', 'parent', 'student', 'admin')),
  permissions jsonb not null default '[]'::jsonb,
  is_system boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists rafiq.account_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_role text not null default 'parent',
  reporter_name text,
  target_type text not null default 'teacher',
  target_name text not null,
  reason text not null,
  details text,
  status text not null default 'open' check (status in ('open', 'reviewing', 'resolved', 'dismissed')),
  resolution text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists rafiq.support_tickets (
  id uuid primary key default gen_random_uuid(),
  requester_name text not null,
  requester_role text not null default 'parent',
  subject text not null,
  body text,
  priority text not null default 'normal' check (priority in ('low', 'normal', 'high')),
  status text not null default 'open' check (status in ('open', 'pending', 'closed')),
  reply text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 3. Teacher platform monitoring
-- ---------------------------------------------------------------------------
create table if not exists rafiq.teacher_classes (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references rafiq.teacher_accounts(id) on delete cascade,
  name text not null,
  level_id uuid references rafiq.levels(id) on delete set null,
  room text,
  students_count int not null default 0 check (students_count >= 0),
  schedule jsonb not null default '[]'::jsonb,
  status text not null default 'active' check (status in ('active', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists teacher_classes_teacher_idx on rafiq.teacher_classes(teacher_id);

create table if not exists rafiq.class_attendance (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references rafiq.teacher_classes(id) on delete cascade,
  session_date date not null default current_date,
  present int not null default 0 check (present >= 0),
  absent int not null default 0 check (absent >= 0),
  late int not null default 0 check (late >= 0),
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists class_attendance_class_idx on rafiq.class_attendance(class_id, session_date desc);

create table if not exists rafiq.teacher_assessments (
  id uuid primary key default gen_random_uuid(),
  class_id uuid references rafiq.teacher_classes(id) on delete cascade,
  teacher_id uuid references rafiq.teacher_accounts(id) on delete cascade,
  title text not null,
  kind text not null default 'quiz' check (kind in ('quiz', 'exam', 'homework', 'project')),
  assessed_on date not null default current_date,
  average numeric(4,1) not null default 0 check (average >= 0 and average <= 20),
  graded_count int not null default 0,
  max_score int not null default 20,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists teacher_assessments_teacher_idx on rafiq.teacher_assessments(teacher_id, assessed_on desc);

create table if not exists rafiq.teacher_reports (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references rafiq.teacher_accounts(id) on delete cascade,
  class_id uuid references rafiq.teacher_classes(id) on delete set null,
  period text not null default 'daily' check (period in ('daily', 'weekly')),
  summary text not null,
  status text not null default 'draft' check (status in ('draft', 'sent', 'failed')),
  sent_at timestamptz,
  parents_count int not null default 0,
  opened_count int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists teacher_reports_teacher_idx on rafiq.teacher_reports(teacher_id, created_at desc);

-- ---------------------------------------------------------------------------
-- 4. Notifications and messages
-- ---------------------------------------------------------------------------
create table if not exists rafiq.notification_templates (
  id uuid primary key default gen_random_uuid(),
  key text not null unique,
  name text not null,
  channel text not null default 'in_app' check (channel in ('in_app', 'push', 'sms')),
  audience text not null default 'all' check (audience in ('all', 'parents', 'students', 'teachers')),
  title text not null,
  body text not null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists rafiq.notifications (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null,
  audience text not null default 'all' check (audience in ('all', 'parents', 'students', 'teachers')),
  template_id uuid references rafiq.notification_templates(id) on delete set null,
  status text not null default 'draft' check (status in ('draft', 'scheduled', 'sent', 'failed')),
  scheduled_at timestamptz,
  sent_at timestamptz,
  recipients int not null default 0,
  delivered int not null default 0,
  failed int not null default 0,
  created_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists rafiq.notification_deliveries (
  id bigserial primary key,
  notification_id uuid not null references rafiq.notifications(id) on delete cascade,
  recipient_type text not null,
  recipient_id uuid,
  recipient_name text not null,
  status text not null default 'queued' check (status in ('queued', 'delivered', 'failed')),
  delivered_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists notification_deliveries_notification_idx on rafiq.notification_deliveries(notification_id);

-- ---------------------------------------------------------------------------
-- 5. Triggers
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array[
    'lesson_experience', 'parent_accounts', 'student_accounts', 'teacher_accounts',
    'roles', 'account_reports', 'support_tickets', 'teacher_classes',
    'class_attendance', 'teacher_assessments', 'teacher_reports',
    'notification_templates', 'notifications'
  ]
  loop
    execute format('drop trigger if exists %I_touch on rafiq.%I', t, t);
    execute format('create trigger %I_touch before update on rafiq.%I for each row execute function rafiq.touch_updated_at()', t, t);
    execute format('drop trigger if exists %I_audit on rafiq.%I', t, t);
    execute format('create trigger %I_audit after insert or update or delete on rafiq.%I for each row execute function rafiq.log_admin_action()', t, t);
  end loop;
end $$;

drop trigger if exists lesson_progress_touch on rafiq.lesson_progress;
create trigger lesson_progress_touch before update on rafiq.lesson_progress
  for each row execute function rafiq.touch_updated_at();

-- ---------------------------------------------------------------------------
-- 6. Row level security: admin only
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array[
    'lesson_experience', 'lesson_progress', 'parent_accounts', 'student_accounts',
    'teacher_accounts', 'roles', 'account_reports', 'support_tickets',
    'teacher_classes', 'class_attendance', 'teacher_assessments',
    'teacher_reports', 'notification_templates', 'notifications',
    'notification_deliveries'
  ]
  loop
    execute format('alter table rafiq.%I enable row level security', t);
    execute format('drop policy if exists %I_admin on rafiq.%I', t, t);
    execute format(
      'create policy %I_admin on rafiq.%I for all to authenticated using (rafiq.is_super_admin()) with check (rafiq.is_super_admin())',
      t, t
    );
  end loop;
end $$;

grant select, insert, update, delete on
  rafiq.lesson_experience, rafiq.parent_accounts, rafiq.student_accounts,
  rafiq.teacher_accounts, rafiq.roles, rafiq.account_reports,
  rafiq.support_tickets, rafiq.teacher_classes, rafiq.class_attendance,
  rafiq.teacher_assessments, rafiq.teacher_reports,
  rafiq.notification_templates, rafiq.notifications
to authenticated;

grant select on rafiq.lesson_progress, rafiq.notification_deliveries to authenticated;
grant usage, select on all sequences in schema rafiq to authenticated;

-- ---------------------------------------------------------------------------
-- 7. Learner-facing surface (no account data leaks)
-- ---------------------------------------------------------------------------
create or replace view rafiq.lesson_experience_public as
select
  e.lesson_id,
  e.stages,
  e.question_count,
  e.question_types,
  e.difficulties,
  e.max_attempts,
  e.feedback_timing,
  e.show_hints,
  e.points_correct,
  e.points_attempt_penalty,
  e.pass_percent,
  e.gate,
  e.encouragement
from rafiq.lesson_experience e
where e.active;

grant select on rafiq.lesson_experience_public to anon, authenticated;

create or replace function rafiq.save_lesson_progress(
  p_lesson_id uuid,
  p_student_key text,
  p_score int default 0,
  p_max_score int default 0,
  p_passed boolean default false,
  p_stage text default 'result',
  p_answers jsonb default '[]'::jsonb,
  p_student_name text default null
)
returns void
language plpgsql
security definer
set search_path = rafiq, public
as $$
begin
  if p_student_key is null or length(p_student_key) < 8 then
    raise exception 'invalid_student_key';
  end if;
  if not exists (select 1 from rafiq.lessons where id = p_lesson_id) then
    raise exception 'lesson_not_found';
  end if;

  insert into rafiq.lesson_progress(lesson_id, student_key, student_name, stage, score, max_score, passed, attempts, answers)
  values (p_lesson_id, p_student_key, p_student_name, coalesce(p_stage, 'result'),
          coalesce(p_score, 0), coalesce(p_max_score, 0), coalesce(p_passed, false), 1, coalesce(p_answers, '[]'::jsonb))
  on conflict (lesson_id, student_key) do update
    set score = greatest(rafiq.lesson_progress.score, excluded.score),
        max_score = excluded.max_score,
        passed = rafiq.lesson_progress.passed or excluded.passed,
        attempts = rafiq.lesson_progress.attempts + 1,
        stage = excluded.stage,
        answers = excluded.answers,
        student_name = coalesce(excluded.student_name, rafiq.lesson_progress.student_name);
end;
$$;

revoke all on function rafiq.save_lesson_progress(uuid, text, int, int, boolean, text, jsonb, text) from public;
grant execute on function rafiq.save_lesson_progress(uuid, text, int, int, boolean, text, jsonb, text) to anon, authenticated;

create or replace function rafiq.lesson_progress_for(p_student_key text)
returns table (lesson_id uuid, score int, max_score int, passed boolean, attempts int, stage text, updated_at timestamptz)
language sql
stable
security definer
set search_path = rafiq, public
as $$
  select p.lesson_id, p.score, p.max_score, p.passed, p.attempts, p.stage, p.updated_at
  from rafiq.lesson_progress p
  where p.student_key = p_student_key
  order by p.updated_at desc;
$$;

revoke all on function rafiq.lesson_progress_for(text) from public;
grant execute on function rafiq.lesson_progress_for(text) to anon, authenticated;

-- A platform (parent/teacher/student) can ask whether its own login is active.
create or replace function rafiq.check_platform_account(p_role text, p_handle text)
returns jsonb
language plpgsql
stable
security definer
set search_path = rafiq, public
as $$
declare
  result jsonb;
begin
  if p_handle is null or length(trim(p_handle)) = 0 then
    return null;
  end if;

  if p_role = 'teacher' then
    select jsonb_build_object(
      'role', 'teacher', 'id', t.id, 'name', t.full_name, 'status', t.status,
      'permissions', t.permissions, 'extra', t.main_subject
    ) into result
    from rafiq.teacher_accounts t where lower(t.email) = lower(trim(p_handle));
  elsif p_role = 'parent' then
    select jsonb_build_object(
      'role', 'parent', 'id', p.id, 'name', p.full_name, 'status', p.status,
      'permissions', '[]'::jsonb, 'extra', p.city
    ) into result
    from rafiq.parent_accounts p where lower(p.email) = lower(trim(p_handle));
  else
    select jsonb_build_object(
      'role', 'student', 'id', s.id, 'name', s.full_name, 'status', s.status,
      'permissions', '[]'::jsonb, 'extra', s.invite_code
    ) into result
    from rafiq.student_accounts s where s.invite_code = trim(p_handle);
  end if;

  return result;
end;
$$;

revoke all on function rafiq.check_platform_account(text, text) from public;
grant execute on function rafiq.check_platform_account(text, text) to anon, authenticated;

-- Simulated delivery: resolves the real recipient accounts and stores one row each.
create or replace function rafiq.dispatch_notification(p_id uuid)
returns int
language plpgsql
security definer
set search_path = rafiq, public
as $$
declare
  n rafiq.notifications;
  target text;
  total int := 0;
begin
  if not rafiq.is_super_admin() then
    raise exception 'not_authorized';
  end if;

  select * into n from rafiq.notifications where id = p_id for update;
  if not found then
    raise exception 'notification_not_found';
  end if;
  if n.status = 'sent' then
    return n.recipients;
  end if;

  delete from rafiq.notification_deliveries where notification_id = p_id;

  for target in select unnest(array['parents', 'students', 'teachers'])
  loop
    if n.audience <> 'all' and n.audience <> target then
      continue;
    end if;

    if target = 'parents' then
      insert into rafiq.notification_deliveries(notification_id, recipient_type, recipient_id, recipient_name, status)
      select p_id, 'parent', p.id, p.full_name, 'delivered'
      from rafiq.parent_accounts p where p.status = 'active';
    elsif target = 'students' then
      insert into rafiq.notification_deliveries(notification_id, recipient_type, recipient_id, recipient_name, status)
      select p_id, 'student', s.id, s.full_name, 'delivered'
      from rafiq.student_accounts s where s.status = 'active';
    else
      insert into rafiq.notification_deliveries(notification_id, recipient_type, recipient_id, recipient_name, status)
      select p_id, 'teacher', t.id, t.full_name, 'delivered'
      from rafiq.teacher_accounts t where t.status = 'active';
    end if;
  end loop;

  update rafiq.notification_deliveries
  set delivered_at = now()
  where notification_id = p_id and status = 'delivered';

  select count(*) into total from rafiq.notification_deliveries where notification_id = p_id;

  update rafiq.notifications
  set status = 'sent', sent_at = now(), recipients = total, delivered = total, failed = 0
  where id = p_id;

  return total;
end;
$$;

revoke all on function rafiq.dispatch_notification(uuid) from public;
grant execute on function rafiq.dispatch_notification(uuid) to authenticated;

-- Sent announcements, readable by the learner and teacher apps.
create or replace view rafiq.platform_notifications as
select id, title, body, audience, sent_at
from rafiq.notifications
where status = 'sent';

grant select on rafiq.platform_notifications to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 8. Seed: default experience, roles, templates, sample platform rows
-- ---------------------------------------------------------------------------
insert into rafiq.lesson_experience(lesson_id, notes)
select null, 'الإعداد الافتراضي لكل درس'
where not exists (select 1 from rafiq.lesson_experience where lesson_id is null);

insert into rafiq.roles(key, label, description, scope, permissions, is_system)
values
  ('teacher', 'أستاذ', 'إدارة أقسامه وحضوره وتقييماته وتقاريره', 'teacher',
   '["classes","attendance","grades","reports","messages"]'::jsonb, true),
  ('head_teacher', 'منسق تربوي', 'يشرف على عدة أقسام دون تعديل حسابات', 'teacher',
   '["classes","attendance","grades","reports","supervise"]'::jsonb, false),
  ('parent', 'ولي أمر', 'متابعة أبنائه فقط', 'parent', '["children","reports","messages"]'::jsonb, true)
on conflict (key) do nothing;

insert into rafiq.notification_templates(key, name, channel, audience, title, body)
values
  ('weekly_report', 'تقرير أسبوعي لولي الأمر', 'push', 'parents',
   'تقرير {{child}} الأسبوعي', 'أنجز {{child}} {{done}} من {{total}} دروس هذا الأسبوع. النتيجة: {{score}}.'),
  ('lesson_published', 'درس جديد متاح', 'in_app', 'students',
   'درس جديد: {{lesson}}', 'أصبح درس {{lesson}} متاحًا الآن. ابدأ التجربة التفاعلية واجمع نقاطك.'),
  ('account_notice', 'تنبيه حساب', 'sms', 'all',
   'تنبيه من رفيق', '{{message}}')
on conflict (key) do nothing;

do $$
declare
  t1 uuid;
  t2 uuid;
  p1 uuid;
  p2 uuid;
  s1 uuid;
  s2 uuid;
  c1 uuid;
  c2 uuid;
  lvl uuid;
begin
  if exists (select 1 from rafiq.teacher_accounts) then
    return;
  end if;

  select id into lvl from rafiq.levels order by sort limit 1;

  insert into rafiq.teacher_accounts(full_name, email, phone, school, main_subject, status, role_key)
  values ('كريم المنصوري', 'karim@rafiq.ma', '0661000001', 'مدرسة النهضة', 'الرياضيات', 'active', 'teacher')
  returning id into t1;
  insert into rafiq.teacher_accounts(full_name, email, phone, school, main_subject, status, role_key)
  values ('نادية العلوي', 'nadia@rafiq.ma', '0661000002', 'مدرسة النهضة', 'اللغة العربية', 'active', 'teacher')
  returning id into t2;

  insert into rafiq.parent_accounts(full_name, email, phone, city)
  values ('أمينة بنعلي', 'amina@rafiq.ma', '0662000001', 'الرباط')
  returning id into p1;
  insert into rafiq.parent_accounts(full_name, email, phone, city)
  values ('يوسف الحسني', 'youssef@rafiq.ma', '0662000002', 'الدار البيضاء')
  returning id into p2;

  insert into rafiq.student_accounts(parent_id, full_name, level_id, invite_code, points)
  values (p1, 'مريم بنعلي', lvl, '482913', 340) returning id into s1;
  insert into rafiq.student_accounts(parent_id, full_name, level_id, invite_code, points)
  values (p1, 'آدم بنعلي', lvl, '551204', 120) returning id into s2;

  insert into rafiq.teacher_classes(teacher_id, name, level_id, room, students_count, schedule, status)
  values (t1, 'القسم 5 أ', lvl, 'قاعة 12', 28,
          '[{"day":"الاثنين","slot":"08:00 - 09:00","subject":"الرياضيات"},{"day":"الأربعاء","slot":"10:00 - 11:00","subject":"الرياضيات"}]'::jsonb, 'active')
  returning id into c1;
  insert into rafiq.teacher_classes(teacher_id, name, level_id, room, students_count, schedule, status)
  values (t2, 'القسم 5 ب', lvl, 'قاعة 9', 26,
          '[{"day":"الثلاثاء","slot":"09:00 - 10:00","subject":"اللغة العربية"}]'::jsonb, 'active')
  returning id into c2;

  insert into rafiq.class_attendance(class_id, session_date, present, absent, late)
  values (c1, current_date - 1, 26, 1, 1), (c1, current_date - 2, 27, 0, 1),
         (c2, current_date - 1, 24, 2, 0);
  insert into rafiq.teacher_assessments(class_id, teacher_id, title, kind, assessed_on, average, graded_count)
  values (c1, t1, 'فرض الكسور', 'quiz', current_date - 3, 14.5, 28),
         (c2, t2, 'اختبار القراءة', 'exam', current_date - 4, 15.2, 26);
  insert into rafiq.teacher_reports(teacher_id, class_id, period, summary, status, sent_at, parents_count, opened_count)
  values (t1, c1, 'weekly', 'تقدم جيد في وحدة الكسور، مع ثلاث حالات تحتاج دعمًا.', 'sent', now() - interval '2 days', 26, 19),
         (t2, c2, 'daily', 'حصة القراءة تمت بانتظام، غياب حالتين.', 'draft', null, 0, 0);

  insert into rafiq.account_reports(reporter_role, reporter_name, target_type, target_name, reason, status)
  values ('parent', 'أمينة بنعلي', 'teacher', 'نادية العلوي', 'تأخر في الرد على الرسائل', 'reviewing');
  insert into rafiq.support_tickets(requester_name, requester_role, subject, body, priority, status)
  values ('يوسف الحسني', 'parent', 'لا أرى تقرير ابني', 'التقرير الأسبوعي لا يظهر في تطبيق ولي الأمر.', 'high', 'open');
end $$;
