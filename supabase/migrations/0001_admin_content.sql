-- Rafiq · Super Admin content platform
-- Schema isolated from the rest of the database, exposed through PostgREST.

create schema if not exists rafiq;
grant usage on schema rafiq to anon, authenticated, service_role;

create table if not exists rafiq.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  display_name text,
  is_super_admin boolean not null default false,
  active boolean not null default true,
  must_change_password boolean not null default false,
  last_login_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists rafiq.academic_years (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  starts_on date,
  ends_on date,
  active boolean not null default true,
  sort int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists rafiq.levels (
  id uuid primary key default gen_random_uuid(),
  year_id uuid not null references rafiq.academic_years(id) on delete restrict,
  name text not null,
  stage text not null default 'ابتدائي',
  active boolean not null default true,
  sort int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists rafiq.subjects (
  id uuid primary key default gen_random_uuid(),
  level_id uuid not null references rafiq.levels(id) on delete restrict,
  name text not null,
  description text,
  icon text not null default 'book',
  tone text not null default 'brand',
  active boolean not null default true,
  sort int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists rafiq.units (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid not null references rafiq.subjects(id) on delete restrict,
  title text not null,
  summary text,
  active boolean not null default true,
  sort int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists rafiq.lessons (
  id uuid primary key default gen_random_uuid(),
  unit_id uuid not null references rafiq.units(id) on delete restrict,
  slug text unique,
  title text not null,
  summary text,
  duration int not null default 20,
  status text not null default 'draft' check (status in ('draft', 'published', 'hidden')),
  content jsonb not null default '[]'::jsonb,
  objectives jsonb not null default '[]'::jsonb,
  skills jsonb not null default '[]'::jsonb,
  sort int not null default 0,
  published_version int not null default 0,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists rafiq.lesson_versions (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references rafiq.lessons(id) on delete cascade,
  version int not null,
  title text not null,
  summary text,
  duration int not null default 20,
  content jsonb not null default '[]'::jsonb,
  objectives jsonb not null default '[]'::jsonb,
  skills jsonb not null default '[]'::jsonb,
  note text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (lesson_id, version)
);

create table if not exists rafiq.questions (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references rafiq.lessons(id) on delete cascade,
  type text not null default 'mcq' check (type in ('mcq', 'short', 'long', 'problem')),
  prompt text not null,
  options jsonb not null default '[]'::jsonb,
  answer jsonb,
  explanation text,
  hint text,
  points int not null default 1,
  difficulty text not null default 'medium' check (difficulty in ('easy', 'medium', 'hard')),
  sort int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists rafiq.admin_audit_log (
  id bigserial primary key,
  actor uuid,
  actor_email text,
  action text not null,
  entity text not null,
  entity_id text,
  details jsonb,
  created_at timestamptz not null default now()
);

create table if not exists rafiq.admin_login_attempts (
  id bigserial primary key,
  email text not null,
  success boolean not null default false,
  reason text,
  created_at timestamptz not null default now()
);

create index if not exists lessons_unit_idx on rafiq.lessons(unit_id);
create index if not exists units_subject_idx on rafiq.units(subject_id);
create index if not exists subjects_level_idx on rafiq.subjects(level_id);
create index if not exists levels_year_idx on rafiq.levels(year_id);
create index if not exists questions_lesson_idx on rafiq.questions(lesson_id);
create index if not exists audit_created_idx on rafiq.admin_audit_log(created_at desc);
create index if not exists attempts_created_idx on rafiq.admin_login_attempts(created_at desc);

-- ---------------------------------------------------------------------------
-- Authorization helper
-- ---------------------------------------------------------------------------
create or replace function rafiq.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = rafiq, public
as $$
  select exists (
    select 1 from rafiq.profiles p
    where p.id = auth.uid() and p.is_super_admin and p.active
  );
$$;

revoke all on function rafiq.is_super_admin() from public;
grant execute on function rafiq.is_super_admin() to anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Updated_at + audit trail
-- ---------------------------------------------------------------------------
create or replace function rafiq.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create or replace function rafiq.log_admin_action()
returns trigger
language plpgsql
security definer
set search_path = rafiq, public
as $$
declare
  actor_email text;
  row_id text;
begin
  select email into actor_email from rafiq.profiles where id = auth.uid();
  if tg_op = 'DELETE' then
    row_id := old.id::text;
  else
    row_id := new.id::text;
  end if;

  insert into rafiq.admin_audit_log(actor, actor_email, action, entity, entity_id, details)
  values (
    auth.uid(),
    actor_email,
    lower(tg_op),
    tg_table_name,
    row_id,
    case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end
  );

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

do $$
declare t text;
begin
  foreach t in array array['academic_years','levels','subjects','units','lessons','questions','profiles']
  loop
    execute format('drop trigger if exists %I_touch on rafiq.%I', t, t);
    execute format('create trigger %I_touch before update on rafiq.%I for each row execute function rafiq.touch_updated_at()', t, t);
    execute format('drop trigger if exists %I_audit on rafiq.%I', t, t);
    execute format('create trigger %I_audit after insert or update or delete on rafiq.%I for each row execute function rafiq.log_admin_action()', t, t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- RPCs
-- ---------------------------------------------------------------------------
create or replace function rafiq.log_login_attempt(p_email text, p_success boolean, p_reason text default null)
returns void
language plpgsql
security definer
set search_path = rafiq, public
as $$
begin
  insert into rafiq.admin_login_attempts(email, success, reason)
  values (lower(coalesce(p_email, '')), coalesce(p_success, false), p_reason);
end;
$$;

revoke all on function rafiq.log_login_attempt(text, boolean, text) from public;
grant execute on function rafiq.log_login_attempt(text, boolean, text) to anon, authenticated;

create or replace function rafiq.record_admin_login()
returns void
language plpgsql
security definer
set search_path = rafiq, public
as $$
begin
  update rafiq.profiles
  set last_login_at = now()
  where id = auth.uid();
end;
$$;

revoke all on function rafiq.record_admin_login() from public;
grant execute on function rafiq.record_admin_login() to authenticated;

create or replace function rafiq.publish_lesson(p_lesson_id uuid, p_note text default null)
returns int
language plpgsql
security definer
set search_path = rafiq, public
as $$
declare
  l rafiq.lessons;
  v int;
begin
  if not rafiq.is_super_admin() then
    raise exception 'not_authorized';
  end if;

  select * into l from rafiq.lessons where id = p_lesson_id for update;
  if not found then
    raise exception 'lesson_not_found';
  end if;

  v := coalesce(l.published_version, 0) + 1;

  insert into rafiq.lesson_versions(lesson_id, version, title, summary, duration, content, objectives, skills, note, created_by)
  values (l.id, v, l.title, l.summary, l.duration, l.content, l.objectives, l.skills, p_note, auth.uid());

  update rafiq.lessons
  set status = 'published', published_version = v, published_at = now()
  where id = l.id;

  return v;
end;
$$;

revoke all on function rafiq.publish_lesson(uuid, text) from public;
grant execute on function rafiq.publish_lesson(uuid, text) to authenticated;

create or replace function rafiq.restore_lesson_version(p_lesson_id uuid, p_version int)
returns int
language plpgsql
security definer
set search_path = rafiq, public
as $$
declare
  snap rafiq.lesson_versions;
begin
  if not rafiq.is_super_admin() then
    raise exception 'not_authorized';
  end if;

  select * into snap from rafiq.lesson_versions
  where lesson_id = p_lesson_id and version = p_version;
  if not found then
    raise exception 'version_not_found';
  end if;

  update rafiq.lessons
  set title = snap.title,
      summary = snap.summary,
      duration = snap.duration,
      content = snap.content,
      objectives = snap.objectives,
      skills = snap.skills
  where id = p_lesson_id;

  return rafiq.publish_lesson(p_lesson_id, 'استرجاع الإصدار ' || p_version);
end;
$$;

revoke all on function rafiq.restore_lesson_version(uuid, int) from public;
grant execute on function rafiq.restore_lesson_version(uuid, int) to authenticated;

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------
alter table rafiq.profiles enable row level security;
alter table rafiq.academic_years enable row level security;
alter table rafiq.levels enable row level security;
alter table rafiq.subjects enable row level security;
alter table rafiq.units enable row level security;
alter table rafiq.lessons enable row level security;
alter table rafiq.lesson_versions enable row level security;
alter table rafiq.questions enable row level security;
alter table rafiq.admin_audit_log enable row level security;
alter table rafiq.admin_login_attempts enable row level security;

-- profiles: a user may read their own profile; admins read all. No client writes.
drop policy if exists profiles_read_self on rafiq.profiles;
create policy profiles_read_self on rafiq.profiles
  for select to authenticated
  using (id = auth.uid() or rafiq.is_super_admin());

drop policy if exists profiles_admin_write on rafiq.profiles;
create policy profiles_admin_write on rafiq.profiles
  for update to authenticated
  using (rafiq.is_super_admin())
  with check (rafiq.is_super_admin());

-- public content: published / active only, plus everything for admins
drop policy if exists years_read on rafiq.academic_years;
create policy years_read on rafiq.academic_years
  for select to anon, authenticated
  using (active or rafiq.is_super_admin());

drop policy if exists years_write on rafiq.academic_years;
create policy years_write on rafiq.academic_years
  for all to authenticated
  using (rafiq.is_super_admin()) with check (rafiq.is_super_admin());

drop policy if exists levels_read on rafiq.levels;
create policy levels_read on rafiq.levels
  for select to anon, authenticated
  using (active or rafiq.is_super_admin());

drop policy if exists levels_write on rafiq.levels;
create policy levels_write on rafiq.levels
  for all to authenticated
  using (rafiq.is_super_admin()) with check (rafiq.is_super_admin());

drop policy if exists subjects_read on rafiq.subjects;
create policy subjects_read on rafiq.subjects
  for select to anon, authenticated
  using (active or rafiq.is_super_admin());

drop policy if exists subjects_write on rafiq.subjects;
create policy subjects_write on rafiq.subjects
  for all to authenticated
  using (rafiq.is_super_admin()) with check (rafiq.is_super_admin());

drop policy if exists units_read on rafiq.units;
create policy units_read on rafiq.units
  for select to anon, authenticated
  using (active or rafiq.is_super_admin());

drop policy if exists units_write on rafiq.units;
create policy units_write on rafiq.units
  for all to authenticated
  using (rafiq.is_super_admin()) with check (rafiq.is_super_admin());

drop policy if exists lessons_read on rafiq.lessons;
create policy lessons_read on rafiq.lessons
  for select to anon, authenticated
  using (status = 'published' or rafiq.is_super_admin());

drop policy if exists lessons_write on rafiq.lessons;
create policy lessons_write on rafiq.lessons
  for all to authenticated
  using (rafiq.is_super_admin()) with check (rafiq.is_super_admin());

drop policy if exists questions_read on rafiq.questions;
create policy questions_read on rafiq.questions
  for select to anon, authenticated
  using (
    rafiq.is_super_admin()
    or exists (select 1 from rafiq.lessons l where l.id = lesson_id and l.status = 'published')
  );

drop policy if exists questions_write on rafiq.questions;
create policy questions_write on rafiq.questions
  for all to authenticated
  using (rafiq.is_super_admin()) with check (rafiq.is_super_admin());

drop policy if exists versions_read on rafiq.lesson_versions;
create policy versions_read on rafiq.lesson_versions
  for select to authenticated
  using (rafiq.is_super_admin());

drop policy if exists audit_read on rafiq.admin_audit_log;
create policy audit_read on rafiq.admin_audit_log
  for select to authenticated
  using (rafiq.is_super_admin());

drop policy if exists attempts_read on rafiq.admin_login_attempts;
create policy attempts_read on rafiq.admin_login_attempts
  for select to authenticated
  using (rafiq.is_super_admin());

-- ---------------------------------------------------------------------------
-- Seed: current curriculum of Rafiq
-- ---------------------------------------------------------------------------
do $$
declare
  y uuid;
  lvl uuid;
  subj uuid;
  unit uuid;
  les uuid;
  lvl2 uuid;
  subj2 uuid;
  unit2 uuid;
begin
  if exists (select 1 from rafiq.academic_years) then
    return;
  end if;

  insert into rafiq.academic_years(name, starts_on, ends_on, active, sort)
  values ('2025 / 2026', '2025-09-01', '2026-06-30', true, 1) returning id into y;

  insert into rafiq.levels(year_id, name, stage, sort) values (y, 'الثالث ابتدائي', 'ابتدائي', 1) returning id into lvl;
  insert into rafiq.levels(year_id, name, stage, sort) values (y, 'الرابع ابتدائي', 'ابتدائي', 2) returning id into lvl2;

  insert into rafiq.subjects(level_id, name, description, icon, tone, sort)
  values (lvl, 'الرياضيات', 'الأعداد والعمليات والهندسة', 'calculator', 'brand', 1) returning id into subj;
  insert into rafiq.subjects(level_id, name, description, icon, tone, sort)
  values (lvl, 'اللغة العربية', 'القراءة والتعبير وقواعد اللغة', 'book-text', 'coral', 2) returning id into subj2;

  insert into rafiq.units(subject_id, title, summary, sort)
  values (subj, 'الوحدة 3 · الأعداد والعمليات', 'الكسور والمقارنة', 1) returning id into unit;
  insert into rafiq.units(subject_id, title, summary, sort)
  values (subj, 'الوحدة 4 · الهندسة', 'المساحات والمحيطات', 2) returning id into unit2;
  insert into rafiq.units(subject_id, title, summary, sort)
  values (subj2, 'الوحدة 2 · القراءة والتحليل', 'نصوص ومفردات', 1) returning id into unit;

  insert into rafiq.lessons(unit_id, slug, title, summary, duration, status, sort, content, objectives, skills)
  values (
    unit2, 'geometry-areas', 'الهندسة: المساحات',
    'حساب مساحة المستطيل والمثلث بأمثلة محلولة.',
    30, 'published', 1,
    '[{"type":"heading","text":"مساحة المستطيل"},{"type":"rule","text":"المساحة = الطول × العرض"},{"type":"example","text":"مستطيل طوله ٦ سم وعرضه ٤ سم، مساحته ٢٤ سم²."},{"type":"heading","text":"مساحة المثلث"},{"type":"formula","text":"المساحة = (القاعدة × الارتفاع) ÷ ٢"},{"type":"text","text":"تخيّل أن المثلث نصف مستطيل يشترك معه في القاعدة والارتفاع."}]'::jsonb,
    '["حساب مساحة المستطيل","حساب مساحة المثلث"]'::jsonb,
    '["القياس","الرسم الهندسي"]'::jsonb
  ) returning id into les;

  insert into rafiq.questions(lesson_id, type, prompt, options, answer, explanation, hint, points, difficulty, sort)
  values
    (les, 'mcq', 'ما مساحة مستطيل طوله ٧ سم وعرضه ٣ سم؟', '["٢١ سم²","١٠ سم²","٢٠ سم²","١٤ سم²"]'::jsonb, '0'::jsonb, '٧ × ٣ = ٢١', 'اضرب الطول في العرض.', 1, 'easy', 1),
    (les, 'short', 'ما مساحة مثلث قاعدته ٨ سم وارتفاعه ٥ سم؟', '[]'::jsonb, '"20"'::jsonb, '٨ × ٥ ÷ ٢ = ٢٠ سم²', 'لا تنسَ القسمة على ٢.', 2, 'medium', 2);

  insert into rafiq.lessons(unit_id, slug, title, summary, duration, status, sort, content, objectives, skills)
  values (
    unit, 'reading-story', 'قراءة: حكاية الجبل الأخضر',
    'نص قرائي مع شرح المفردات الجديدة.',
    22, 'published', 1,
    '[{"type":"heading","text":"مقتطف"},{"type":"text","text":"في قرية صغيرة عند سفح الجبل، كان الأطفال يصعدون كل صباح ليجمعوا الحطب، ويحملون معهم حكاياتهم الصغيرة."},{"type":"heading","text":"المفردات"},{"type":"definition","term":"سفح","text":"أسفل الجبل."},{"type":"definition","term":"الحطب","text":"ما يُجمع من أغصان للوقود."}]'::jsonb,
    '["استخراج الفكرة العامة","شرح معاني المفردات الجديدة"]'::jsonb,
    '["القراءة المتأنية"]'::jsonb
  );
end $$;

-- ---------------------------------------------------------------------------
-- Privileges (RLS still decides which rows)
-- ---------------------------------------------------------------------------
grant select on rafiq.academic_years, rafiq.levels, rafiq.subjects, rafiq.units, rafiq.lessons, rafiq.questions to anon;
grant select, insert, update, delete on rafiq.academic_years, rafiq.levels, rafiq.subjects, rafiq.units, rafiq.lessons, rafiq.questions to authenticated;
grant select, update on rafiq.profiles to authenticated;
grant select on rafiq.lesson_versions, rafiq.admin_audit_log, rafiq.admin_login_attempts to authenticated;
grant usage, select on all sequences in schema rafiq to authenticated;

-- Published snapshot read by the learner platforms
create or replace view rafiq.published_lessons as
select
  l.id, l.unit_id, l.slug, l.sort,
  v.version as published_version,
  v.title, v.summary, v.duration, v.content, v.objectives, v.skills,
  l.published_at, l.updated_at
from rafiq.lessons l
join rafiq.lesson_versions v
  on v.lesson_id = l.id and v.version = l.published_version
where l.status = 'published';

grant select on rafiq.published_lessons to anon, authenticated;

-- Give the seeded published lessons their first snapshot
insert into rafiq.lesson_versions(lesson_id, version, title, summary, duration, content, objectives, skills, note)
select l.id, 1, l.title, l.summary, l.duration, l.content, l.objectives, l.skills, 'الإصدار الأول'
from rafiq.lessons l
where l.status = 'published' and l.published_version = 0
  and not exists (select 1 from rafiq.lesson_versions v where v.lesson_id = l.id);

update rafiq.lessons l
set published_version = 1, published_at = coalesce(l.published_at, now())
where l.status = 'published' and l.published_version = 0;
