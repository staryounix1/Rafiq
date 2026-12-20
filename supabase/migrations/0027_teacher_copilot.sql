-- ---------------------------------------------------------------------------
-- Rafiq · 0027 — Telegram teacher copilot, attendance, grades and parent alerts.
-- The mission named this 0026, but 0026_agent_chat already exists in this repo,
-- so this migration takes the next free number. Existing teacher_classes and
-- level students are mirrored into classes/class_students so the bot works with
-- real school data; future changes are kept in step by triggers.
-- ---------------------------------------------------------------------------

create table if not exists rafiq.classes (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  level_id text,
  academic_year text not null default '2024-2025',
  created_at timestamptz not null default now()
);

create index if not exists classes_level_idx on rafiq.classes(level_id);

create table if not exists rafiq.class_students (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references rafiq.classes(id) on delete cascade,
  student_id uuid not null references rafiq.student_accounts(id) on delete cascade,
  student_name text not null,
  created_at timestamptz not null default now(),
  unique (class_id, student_id)
);

create index if not exists class_students_class_idx on rafiq.class_students(class_id);

create table if not exists rafiq.teacher_bot_auth (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references auth.users(id) on delete cascade,
  telegram_chat_id bigint not null unique check (telegram_chat_id > 0),
  teacher_name text,
  assigned_class_ids uuid[] not null default '{}'::uuid[],
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists teacher_bot_auth_teacher_idx on rafiq.teacher_bot_auth(teacher_id);

create table if not exists rafiq.attendance_records (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references rafiq.classes(id) on delete cascade,
  student_id uuid not null references rafiq.student_accounts(id) on delete cascade,
  date date not null default current_date,
  session_period text not null default 'صباحي',
  status text not null check (status in ('absent', 'late', 'present')),
  recorded_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  unique (class_id, student_id, date, session_period)
);

create index if not exists attendance_records_class_date_idx
  on rafiq.attendance_records(class_id, date desc);

create table if not exists rafiq.student_grades (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references rafiq.classes(id) on delete cascade,
  student_id uuid not null references rafiq.student_accounts(id) on delete cascade,
  subject text,
  assessment_title text not null,
  score numeric(6, 2) not null,
  max_score numeric(6, 2) not null default 20 check (max_score > 0),
  date date not null default current_date,
  recorded_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  unique (class_id, student_id, assessment_title, date)
);

create index if not exists student_grades_student_date_idx
  on rafiq.student_grades(student_id, date desc);

create table if not exists rafiq.parent_notifications (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null references rafiq.parent_accounts(id) on delete cascade,
  student_id uuid references rafiq.student_accounts(id) on delete set null,
  type text not null check (type in ('attendance_alert', 'grade_alert', 'teacher_announcement')),
  title text not null,
  body text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists parent_notifications_parent_idx
  on rafiq.parent_notifications(parent_id, created_at desc);

create index if not exists parent_notifications_student_idx
  on rafiq.parent_notifications(student_id);

-- ---------------------------------------------------------------------------
-- Sync existing classes and students; keep future changes in step.
-- ---------------------------------------------------------------------------
insert into rafiq.classes (id, name, level_id)
select tc.id, tc.name, tc.level_id::text
from rafiq.teacher_classes tc
on conflict (id) do update
set name = excluded.name,
    level_id = excluded.level_id;

insert into rafiq.class_students (class_id, student_id, student_name)
select tc.id, s.id, s.full_name
from rafiq.teacher_classes tc
join rafiq.student_accounts s on s.level_id = tc.level_id
on conflict (class_id, student_id) do update
set student_name = excluded.student_name;

create or replace function rafiq.sync_classes_from_teacher_classes()
returns trigger
language plpgsql
security definer
set search_path = rafiq, public
as $$
begin
  if tg_op = 'DELETE' then
    delete from rafiq.classes where id = old.id;
    return old;
  end if;

  insert into rafiq.classes (id, name, level_id)
  values (new.id, new.name, new.level_id::text)
  on conflict (id) do update
  set name = excluded.name,
      level_id = excluded.level_id;

  return new;
end;
$$;

revoke all on function rafiq.sync_classes_from_teacher_classes() from public;

drop trigger if exists teacher_classes_sync_bot on rafiq.teacher_classes;
create trigger teacher_classes_sync_bot
  after insert or update or delete on rafiq.teacher_classes
  for each row execute function rafiq.sync_classes_from_teacher_classes();

create or replace function rafiq.sync_class_students_from_student()
returns trigger
language plpgsql
security definer
set search_path = rafiq, public
as $$
begin
  if tg_op = 'DELETE' then
    delete from rafiq.class_students where student_id = old.id;
    return old;
  end if;

  if tg_op = 'UPDATE' and old.level_id is distinct from new.level_id then
    delete from rafiq.class_students cs
    using rafiq.classes c
    where cs.class_id = c.id
      and cs.student_id = new.id
      and c.level_id is distinct from new.level_id::text;
  end if;

  if new.level_id is not null then
    insert into rafiq.class_students (class_id, student_id, student_name)
    select tc.id, new.id, new.full_name
    from rafiq.teacher_classes tc
    where tc.level_id = new.level_id
    on conflict (class_id, student_id) do update
    set student_name = excluded.student_name;
  end if;

  return new;
end;
$$;

revoke all on function rafiq.sync_class_students_from_student() from public;

drop trigger if exists student_accounts_sync_bot on rafiq.student_accounts;
create trigger student_accounts_sync_bot
  after insert or update of full_name, level_id or delete on rafiq.student_accounts
  for each row execute function rafiq.sync_class_students_from_student();

-- ---------------------------------------------------------------------------
-- Row level security and grants. The bot uses service_role; parents read only
-- their own alerts through the RPCs below.
-- ---------------------------------------------------------------------------
alter table rafiq.classes enable row level security;
alter table rafiq.class_students enable row level security;
alter table rafiq.teacher_bot_auth enable row level security;
alter table rafiq.attendance_records enable row level security;
alter table rafiq.student_grades enable row level security;
alter table rafiq.parent_notifications enable row level security;

revoke all on table
  rafiq.classes,
  rafiq.class_students,
  rafiq.teacher_bot_auth,
  rafiq.attendance_records,
  rafiq.student_grades,
  rafiq.parent_notifications
from public, anon, authenticated;

grant select, insert, update, delete on table
  rafiq.classes,
  rafiq.class_students,
  rafiq.teacher_bot_auth,
  rafiq.attendance_records,
  rafiq.student_grades,
  rafiq.parent_notifications
to service_role;

-- ---------------------------------------------------------------------------
-- Parent RPCs: scoped to the signed-in parent's own children.
-- ---------------------------------------------------------------------------
create or replace function rafiq.my_parent_notifications(p_limit integer default 30)
returns table (
  id uuid,
  student_id uuid,
  student_name text,
  type text,
  title text,
  body text,
  is_read boolean,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = rafiq, public
as $$
declare
  v_parent uuid;
begin
  if auth.uid() is null then
    return;
  end if;

  select p.id into v_parent
  from rafiq.parent_accounts p
  where p.auth_user_id = auth.uid()
    and p.status = 'active'
  limit 1;

  if v_parent is null then
    return;
  end if;

  return query
    select n.id,
           n.student_id,
           s.full_name,
           n.type,
           n.title,
           n.body,
           n.is_read,
           n.created_at
    from rafiq.parent_notifications n
    join rafiq.student_accounts s
      on s.id = n.student_id and s.parent_id = v_parent
    where n.parent_id = v_parent
    order by n.created_at desc
    limit greatest(1, least(coalesce(p_limit, 30), 100));
end;
$$;

create or replace function rafiq.mark_parent_notification_read(p_id uuid)
returns boolean
language plpgsql
security definer
set search_path = rafiq, public
as $$
declare
  v_parent uuid;
begin
  if auth.uid() is null or p_id is null then
    return false;
  end if;

  select p.id into v_parent
  from rafiq.parent_accounts p
  where p.auth_user_id = auth.uid()
    and p.status = 'active'
  limit 1;

  if v_parent is null then
    return false;
  end if;

  update rafiq.parent_notifications n
  set is_read = true
  where n.id = p_id
    and n.parent_id = v_parent;

  return found;
end;
$$;

revoke all on function rafiq.my_parent_notifications(integer) from public, anon, authenticated;
revoke all on function rafiq.mark_parent_notification_read(uuid) from public, anon, authenticated;
grant execute on function rafiq.my_parent_notifications(integer) to authenticated, service_role;
grant execute on function rafiq.mark_parent_notification_read(uuid) to authenticated, service_role;
