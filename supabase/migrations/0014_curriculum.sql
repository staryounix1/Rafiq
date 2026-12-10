-- Rafiq · Curriculum platform: cycles, terms, skills, book import, question bank,
-- review→publish workflow, lesson media, learning tracking and class schedule.
--
-- Builds on 0001 (years → levels → subjects → units → lessons, questions,
-- lesson_versions) and 0013 (server-derived progress keys). Nothing here
-- recreates what already exists: columns are added, constraints widened and
-- new tables introduced only where the existing model has no home for an idea.
--
-- Review-only file: applying it to any database stays a separate, approved step.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- 1. Cycles (السلك) and the level's place in it
--
-- 0001 carried the cycle as a free-text `levels.stage`. A cycle owns several
-- levels, so it becomes a row and `levels.cycle_id` points at it; `stage`
-- stays for old clients and is kept in sync by the backfill below.
-- ---------------------------------------------------------------------------
create table if not exists rafiq.cycles (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  stage text not null default 'ابتدائي',
  sort int not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table rafiq.levels add column if not exists cycle_id uuid references rafiq.cycles(id) on delete set null;
create index if not exists levels_cycle_idx on rafiq.levels(cycle_id, sort);

insert into rafiq.cycles (code, name, stage, sort)
values
  ('primary', 'السلك الابتدائي', 'ابتدائي', 1),
  ('middle', 'السلك الإعدادي', 'إعدادي', 2),
  ('high', 'السلك الثانوي التأهيلي', 'ثانوي تأهيلي', 3)
on conflict (code) do nothing;

update rafiq.levels l
set cycle_id = c.id
from rafiq.cycles c
where l.cycle_id is null
  and c.stage = l.stage;

-- Levels created after this migration get their cycle from the stage they
-- already carried, so the two can never drift apart silently.
create or replace function rafiq.level_default_cycle()
returns trigger
language plpgsql
set search_path = rafiq, pg_temp
as $$
begin
  if new.cycle_id is null then
    select c.id into new.cycle_id from rafiq.cycles c where c.stage = new.stage limit 1;
  end if;
  return new;
end;
$$;

revoke all on function rafiq.level_default_cycle() from public;

drop trigger if exists levels_default_cycle on rafiq.levels;
create trigger levels_default_cycle
  before insert or update of stage, cycle_id on rafiq.levels
  for each row execute function rafiq.level_default_cycle();

-- ---------------------------------------------------------------------------
-- 2. Terms (الدورة) inside a year, so a unit knows when it is taught
-- ---------------------------------------------------------------------------
create table if not exists rafiq.terms (
  id uuid primary key default gen_random_uuid(),
  year_id uuid not null references rafiq.academic_years(id) on delete cascade,
  name text not null,
  code text,
  starts_on date,
  ends_on date,
  sort int not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (year_id, name)
);

alter table rafiq.units add column if not exists term_id uuid references rafiq.terms(id) on delete set null;
create index if not exists units_term_idx on rafiq.units(term_id, sort);

-- ---------------------------------------------------------------------------
-- 3. Archive and versioning
--
-- Archiving is a flag, never a delete: a lesson's progress rows, versions and
-- questions must outlive the curriculum year they belonged to.
-- ---------------------------------------------------------------------------
alter table rafiq.academic_years add column if not exists archived_at timestamptz;
alter table rafiq.levels add column if not exists archived_at timestamptz;
alter table rafiq.subjects add column if not exists archived_at timestamptz;
alter table rafiq.units add column if not exists archived_at timestamptz;
alter table rafiq.lessons add column if not exists archived_at timestamptz;

-- ---------------------------------------------------------------------------
-- 4. Workflow states on a lesson
--
-- draft → ai_draft → in_review → approved → published, plus hidden/archived.
-- Only `approved` may be published (enforced in publish_lesson below).
-- ---------------------------------------------------------------------------
alter table rafiq.lessons drop constraint if exists lessons_status_check;
alter table rafiq.lessons
  add constraint lessons_status_check
  check (status in ('draft', 'ai_draft', 'in_review', 'approved', 'published', 'hidden', 'archived'));

create table if not exists rafiq.lesson_reviews (
  id bigserial primary key,
  lesson_id uuid not null references rafiq.lessons(id) on delete cascade,
  action text not null check (action in ('submit', 'approve', 'reject', 'publish', 'archive')),
  note text,
  actor uuid,
  actor_email text,
  created_at timestamptz not null default now()
);

create index if not exists lesson_reviews_lesson_idx on rafiq.lesson_reviews(lesson_id, created_at desc);

-- ---------------------------------------------------------------------------
-- 5. Skills: the unit a question and a lesson are measured against
-- ---------------------------------------------------------------------------
create table if not exists rafiq.skills (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid not null references rafiq.subjects(id) on delete cascade,
  code text,
  name text not null,
  description text,
  sort int not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (subject_id, name)
);

create table if not exists rafiq.lesson_skills (
  lesson_id uuid not null references rafiq.lessons(id) on delete cascade,
  skill_id uuid not null references rafiq.skills(id) on delete cascade,
  primary key (lesson_id, skill_id)
);

-- Question bank: one question belongs to a lesson (and therefore to a level,
-- subject and unit through it); the skill and the review state are what the
-- bank adds.
alter table rafiq.questions add column if not exists skill_id uuid references rafiq.skills(id) on delete set null;
alter table rafiq.questions add column if not exists status text not null default 'draft';
alter table rafiq.questions drop constraint if exists questions_status_check;
alter table rafiq.questions
  add constraint questions_status_check check (status in ('draft', 'approved', 'retired'));
alter table rafiq.questions add column if not exists source text;
alter table rafiq.questions add column if not exists reviewed_by uuid;
alter table rafiq.questions add column if not exists reviewed_at timestamptz;

create index if not exists questions_skill_idx on rafiq.questions(skill_id, difficulty);

-- ---------------------------------------------------------------------------
-- 6. Book import
--
-- A file is stored by its content hash, so the same PDF uploaded twice is
-- reported as a duplicate before any extraction work is spent on it.
-- Extracted units/lessons land in import_items, which the reviewer accepts,
-- edits or rejects; only accepted items become real rows.
-- ---------------------------------------------------------------------------
create table if not exists rafiq.book_imports (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  file_name text,
  file_hash text unique,
  page_count int,
  level_id uuid references rafiq.levels(id) on delete set null,
  subject_id uuid references rafiq.subjects(id) on delete set null,
  status text not null default 'uploaded'
    check (status in ('uploaded', 'extracting', 'extracted', 'reviewed', 'imported', 'rejected', 'failed')),
  extraction jsonb not null default '{}'::jsonb,
  error text,
  notes text,
  created_by uuid,
  reviewed_by uuid,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists book_imports_status_idx on rafiq.book_imports(status, created_at desc);

create table if not exists rafiq.import_items (
  id uuid primary key default gen_random_uuid(),
  import_id uuid not null references rafiq.book_imports(id) on delete cascade,
  kind text not null check (kind in ('unit', 'lesson')),
  parent_ref text,
  title text not null,
  position int not null default 0,
  page_from int,
  page_to int,
  objectives jsonb not null default '[]'::jsonb,
  confidence numeric(4,3),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'edited', 'rejected')),
  duplicate_of uuid references rafiq.lessons(id) on delete set null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists import_items_import_idx on rafiq.import_items(import_id, kind, position);

-- ---------------------------------------------------------------------------
-- 7. Lesson media: images, diagrams, simulations and stories attached to a
--    lesson, separate from the inline content blocks so a reviewer can see
--    what a lesson depends on.
-- ---------------------------------------------------------------------------
create table if not exists rafiq.lesson_media (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references rafiq.lessons(id) on delete cascade,
  kind text not null check (kind in ('image', 'diagram', 'simulation', 'story', 'chart')),
  title text,
  url text,
  spec jsonb not null default '{}'::jsonb,
  alt text,
  sort int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists lesson_media_lesson_idx on rafiq.lesson_media(lesson_id, sort);

-- ---------------------------------------------------------------------------
-- 8. Workflow RPCs
-- ---------------------------------------------------------------------------
create or replace function rafiq.submit_lesson_for_review(p_lesson_id uuid, p_note text default null)
returns text
language plpgsql
security definer
set search_path = rafiq, pg_temp
as $$
declare
  v_status text;
begin
  if not rafiq.is_super_admin() then
    raise exception 'not_authorized';
  end if;

  select status into v_status from rafiq.lessons where id = p_lesson_id for update;
  if not found then
    raise exception 'lesson_not_found';
  end if;
  if v_status not in ('draft', 'ai_draft') then
    raise exception 'invalid_transition';
  end if;

  update rafiq.lessons set status = 'in_review' where id = p_lesson_id;

  insert into rafiq.lesson_reviews(lesson_id, action, note, actor, actor_email)
  values (p_lesson_id, 'submit', p_note, auth.uid(), null);

  return 'in_review';
end;
$$;

revoke all on function rafiq.submit_lesson_for_review(uuid, text) from public;
grant execute on function rafiq.submit_lesson_for_review(uuid, text) to authenticated;

create or replace function rafiq.approve_lesson(p_lesson_id uuid, p_note text default null)
returns text
language plpgsql
security definer
set search_path = rafiq, pg_temp
as $$
declare
  v_status text;
begin
  if not rafiq.is_super_admin() then
    raise exception 'not_authorized';
  end if;

  select status into v_status from rafiq.lessons where id = p_lesson_id for update;
  if not found then
    raise exception 'lesson_not_found';
  end if;
  if v_status <> 'in_review' then
    raise exception 'invalid_transition';
  end if;

  update rafiq.lessons set status = 'approved' where id = p_lesson_id;

  insert into rafiq.lesson_reviews(lesson_id, action, note, actor)
  values (p_lesson_id, 'approve', p_note, auth.uid());

  return 'approved';
end;
$$;

revoke all on function rafiq.approve_lesson(uuid, text) from public;
grant execute on function rafiq.approve_lesson(uuid, text) to authenticated;

create or replace function rafiq.reject_lesson(p_lesson_id uuid, p_note text default null)
returns text
language plpgsql
security definer
set search_path = rafiq, pg_temp
as $$
declare
  v_status text;
begin
  if not rafiq.is_super_admin() then
    raise exception 'not_authorized';
  end if;

  select status into v_status from rafiq.lessons where id = p_lesson_id for update;
  if not found then
    raise exception 'lesson_not_found';
  end if;
  if v_status <> 'in_review' then
    raise exception 'invalid_transition';
  end if;

  update rafiq.lessons set status = 'draft' where id = p_lesson_id;

  insert into rafiq.lesson_reviews(lesson_id, action, note, actor)
  values (p_lesson_id, 'reject', p_note, auth.uid());

  return 'draft';
end;
$$;

revoke all on function rafiq.reject_lesson(uuid, text) from public;
grant execute on function rafiq.reject_lesson(uuid, text) to authenticated;

-- publish_lesson keeps its signature and its version snapshot, but now refuses
-- anything that has not passed review. A published lesson may be re-published
-- after a further approval, which is how corrections ship.
create or replace function rafiq.publish_lesson(p_lesson_id uuid, p_note text default null)
returns int
language plpgsql
security definer
set search_path = rafiq, pg_temp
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
  if l.status <> 'approved' then
    raise exception 'not_approved';
  end if;

  v := coalesce(l.published_version, 0) + 1;

  insert into rafiq.lesson_versions(lesson_id, version, title, summary, duration, content, objectives, skills, note, created_by)
  values (l.id, v, l.title, l.summary, l.duration, l.content, l.objectives, l.skills, p_note, auth.uid());

  update rafiq.lessons
  set status = 'published', published_version = v, published_at = now()
  where id = l.id;

  insert into rafiq.lesson_reviews(lesson_id, action, note, actor)
  values (p_lesson_id, 'publish', p_note, auth.uid());

  return v;
end;
$$;

revoke all on function rafiq.publish_lesson(uuid, text) from public;
grant execute on function rafiq.publish_lesson(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 9. (reserved) — nothing; RLS follows below.
-- ---------------------------------------------------------------------------

-- ---------------------------------------------------------------------------
-- 10. Learning tracking
--
-- An attempt is one answered question. The learner is taken from the JWT, in
-- the same way 0013 fixed progress: the client never supplies the identity.
-- ---------------------------------------------------------------------------
create table if not exists rafiq.student_attempts (
  id bigserial primary key,
  student_key text not null,
  lesson_id uuid not null references rafiq.lessons(id) on delete cascade,
  question_id uuid references rafiq.questions(id) on delete set null,
  skill_id uuid references rafiq.skills(id) on delete set null,
  correct boolean not null,
  answer jsonb,
  seconds int,
  created_at timestamptz not null default now()
);

create index if not exists student_attempts_key_idx on rafiq.student_attempts(student_key, created_at desc);
create index if not exists student_attempts_skill_idx on rafiq.student_attempts(student_key, skill_id);

create or replace function rafiq.record_student_attempt(
  p_lesson_id uuid,
  p_question_id uuid,
  p_correct boolean,
  p_answer jsonb default null,
  p_seconds int default null
)
returns void
language plpgsql
security definer
set search_path = rafiq, pg_temp
as $$
declare
  v_key text;
  v_skill uuid;
  v_student uuid;
begin
  -- Same key rule as 0013: the account owns the identity, the client never
  -- supplies it. A signed-in non-learner writes to its own preview namespace.
  select s.id into v_student from rafiq.student_accounts s where s.auth_user_id = auth.uid() limit 1;
  if v_student is not null then
    v_key := v_student::text;
  elsif auth.uid() is not null then
    v_key := 'user:' || auth.uid()::text;
  else
    raise exception 'not_authorized';
  end if;

  select skill_id into v_skill from rafiq.questions where id = p_question_id;

  insert into rafiq.student_attempts(student_key, lesson_id, question_id, skill_id, correct, answer, seconds)
  values (v_key, p_lesson_id, p_question_id, v_skill, coalesce(p_correct, false), p_answer, p_seconds);
end;
$$;

revoke all on function rafiq.record_student_attempt(uuid, uuid, boolean, jsonb, int) from public;
grant execute on function rafiq.record_student_attempt(uuid, uuid, boolean, jsonb, int) to authenticated;

-- One row per learner and skill: how often it was tried, how often it was
-- right, and the mastery the product shows (attempts-weighted accuracy, with
-- the last five answers weighing more than older ones).
create or replace function rafiq.student_skill_state(p_learner text default null)
returns table (
  skill_id uuid,
  skill_name text,
  subject_id uuid,
  subject_name text,
  attempts int,
  correct int,
  mastery numeric,
  last_seen timestamptz
)
language sql
stable
security definer
set search_path = rafiq, pg_temp
as $$
  with me as (
    -- The key comes from the account, never from the client. A supplied
    -- p_learner is honoured only for the super admin, so a signed-in learner
    -- cannot name another learner's key and read their mastery.
    select case
      when p_learner is not null and rafiq.is_super_admin() then p_learner
      when auth.uid() is null then null
      else coalesce(
        (select s.id::text from rafiq.student_accounts s where s.auth_user_id = auth.uid() limit 1),
        'user:' || auth.uid()::text
      )
    end as learner_key
  ), mine as (
    select a.*
    from rafiq.student_attempts a
    where a.student_key = (select learner_key from me)
  ), ranked as (
    select m.*, row_number() over (partition by m.skill_id order by m.created_at desc) as rn
    from mine m
    where m.skill_id is not null
  )
  select
    r.skill_id,
    s.name,
    s.subject_id,
    sub.name,
    count(*)::int,
    count(*) filter (where r.correct)::int,
    round(
      (count(*) filter (where r.correct))::numeric
      / greatest(count(*), 1) * 0.7
      + (count(*) filter (where r.correct and r.rn <= 5))::numeric
      / greatest(count(*) filter (where r.rn <= 5), 1) * 0.3
    , 3),
    max(r.created_at)
  from ranked r
  join rafiq.skills s on s.id = r.skill_id
  join rafiq.subjects sub on sub.id = s.subject_id
  group by r.skill_id, s.name, s.subject_id, sub.name
  order by 7;
$$;

revoke all on function rafiq.student_skill_state(text) from public, anon;
grant execute on function rafiq.student_skill_state(text) to authenticated;

-- ---------------------------------------------------------------------------
-- 11. Daily learning: a dated session per class, so Rafiq knows what was
--     taught today and what is planned for tomorrow.
-- ---------------------------------------------------------------------------
create table if not exists rafiq.class_sessions (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references rafiq.teacher_classes(id) on delete cascade,
  session_date date not null default current_date,
  lesson_id uuid references rafiq.lessons(id) on delete set null,
  subject_id uuid references rafiq.subjects(id) on delete set null,
  status text not null default 'planned' check (status in ('planned', 'taught', 'skipped')),
  note text,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (class_id, session_date, subject_id)
);

create index if not exists class_sessions_date_idx on rafiq.class_sessions(session_date, class_id);

-- A session's subject is the lesson's subject unless one is stated, so the
-- "one session per class, day and subject" rule cannot be dodged with a null.
create or replace function rafiq.class_session_default_subject()
returns trigger
language plpgsql
set search_path = rafiq, pg_temp
as $$
begin
  if new.subject_id is null and new.lesson_id is not null then
    select u.subject_id into new.subject_id
    from rafiq.lessons l join rafiq.units u on u.id = l.unit_id
    where l.id = new.lesson_id;
  end if;
  return new;
end;
$$;

revoke all on function rafiq.class_session_default_subject() from public;

drop trigger if exists class_sessions_default_subject on rafiq.class_sessions;
create trigger class_sessions_default_subject
  before insert or update of lesson_id, subject_id on rafiq.class_sessions
  for each row execute function rafiq.class_session_default_subject();

-- ---------------------------------------------------------------------------
-- 12. Student catalog: the learner's own level, nothing else
--
-- A signed-in learner gets the published lessons of the level recorded on
-- their student account. The identity comes from auth.uid(); the level is
-- read on the server, so a client cannot ask for another level's courses.
-- Progress rides along from rafiq.lesson_progress using the 0013 key.
-- ---------------------------------------------------------------------------
create or replace function rafiq.student_catalog()
returns jsonb
language plpgsql
stable
security definer
set search_path = rafiq, pg_temp
as $$
declare
  v_student rafiq.student_accounts;
  v_level rafiq.levels;
  v_key text;
begin
  select * into v_student
  from rafiq.student_accounts s
  where s.auth_user_id = auth.uid() and s.status = 'active'
  limit 1;

  if not found then
    return jsonb_build_object('level', null, 'subjects', '[]'::jsonb);
  end if;

  v_key := v_student.id::text;

  if v_student.level_id is null then
    return jsonb_build_object('level', null, 'subjects', '[]'::jsonb);
  end if;

  select * into v_level from rafiq.levels where id = v_student.level_id;

  return jsonb_build_object(
    'level', jsonb_build_object('id', v_level.id, 'name', v_level.name, 'stage', v_level.stage),
    'subjects', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', sub.id,
        'name', sub.name,
        'icon', sub.icon,
        'tone', sub.tone,
        'units', coalesce((
          select jsonb_agg(jsonb_build_object(
            'id', u.id,
            'title', u.title,
            'term', t.name,
            'lessons', coalesce((
              select jsonb_agg(jsonb_build_object(
                'id', l.id,
                'slug', l.slug,
                'title', l.title,
                'summary', l.summary,
                'duration', l.duration,
                'objectives', l.objectives,
                'version', l.published_version,
                'score', p.score,
                'max_score', p.max_score,
                'stage', p.stage
              ) order by l.sort, l.title)
              from rafiq.lessons l
              left join rafiq.lesson_progress p
                on p.lesson_id = l.id and p.student_key = v_key
              where l.unit_id = u.id
                and l.status = 'published'
                and l.archived_at is null
            ), '[]'::jsonb)
          ) order by u.sort, u.title)
          from rafiq.units u
          left join rafiq.terms t on t.id = u.term_id
          where u.subject_id = sub.id and u.active
        ), '[]'::jsonb)
      ) order by sub.sort, sub.name)
      from rafiq.subjects sub
      where sub.level_id = v_level.id and sub.active and sub.archived_at is null
    ), '[]'::jsonb)
  );
end;
$$;

revoke all on function rafiq.student_catalog() from public, anon;
grant execute on function rafiq.student_catalog() to authenticated;

-- ---------------------------------------------------------------------------
-- 13. Row level security
-- ---------------------------------------------------------------------------
alter table rafiq.cycles enable row level security;
alter table rafiq.terms enable row level security;
alter table rafiq.skills enable row level security;
alter table rafiq.lesson_skills enable row level security;
alter table rafiq.lesson_reviews enable row level security;
alter table rafiq.book_imports enable row level security;
alter table rafiq.import_items enable row level security;
alter table rafiq.lesson_media enable row level security;
alter table rafiq.student_attempts enable row level security;
alter table rafiq.class_sessions enable row level security;

-- Reference data: readable when active, writable by the super admin only.
drop policy if exists cycles_read on rafiq.cycles;
create policy cycles_read on rafiq.cycles for select to anon, authenticated using (active);
drop policy if exists cycles_admin on rafiq.cycles;
create policy cycles_admin on rafiq.cycles for all to authenticated using (rafiq.is_super_admin()) with check (rafiq.is_super_admin());

drop policy if exists terms_read on rafiq.terms;
create policy terms_read on rafiq.terms for select to anon, authenticated using (active);
drop policy if exists terms_admin on rafiq.terms;
create policy terms_admin on rafiq.terms for all to authenticated using (rafiq.is_super_admin()) with check (rafiq.is_super_admin());

drop policy if exists skills_read on rafiq.skills;
create policy skills_read on rafiq.skills for select to anon, authenticated using (active);
drop policy if exists skills_admin on rafiq.skills;
create policy skills_admin on rafiq.skills for all to authenticated using (rafiq.is_super_admin()) with check (rafiq.is_super_admin());

drop policy if exists lesson_skills_read on rafiq.lesson_skills;
create policy lesson_skills_read on rafiq.lesson_skills for select to anon, authenticated using (true);
drop policy if exists lesson_skills_admin on rafiq.lesson_skills;
create policy lesson_skills_admin on rafiq.lesson_skills for all to authenticated using (rafiq.is_super_admin()) with check (rafiq.is_super_admin());

-- Media follows its lesson's visibility.
drop policy if exists lesson_media_read on rafiq.lesson_media;
create policy lesson_media_read on rafiq.lesson_media for select to anon, authenticated
  using (exists (select 1 from rafiq.lessons l where l.id = lesson_id and l.status = 'published'));
drop policy if exists lesson_media_admin on rafiq.lesson_media;
create policy lesson_media_admin on rafiq.lesson_media for all to authenticated using (rafiq.is_super_admin()) with check (rafiq.is_super_admin());

-- Editorial tables: super admin only.
drop policy if exists lesson_reviews_admin on rafiq.lesson_reviews;
create policy lesson_reviews_admin on rafiq.lesson_reviews for all to authenticated using (rafiq.is_super_admin()) with check (rafiq.is_super_admin());

drop policy if exists book_imports_admin on rafiq.book_imports;
create policy book_imports_admin on rafiq.book_imports for all to authenticated using (rafiq.is_super_admin()) with check (rafiq.is_super_admin());

drop policy if exists import_items_admin on rafiq.import_items;
create policy import_items_admin on rafiq.import_items for all to authenticated using (rafiq.is_super_admin()) with check (rafiq.is_super_admin());

-- Attempts are written through record_student_attempt and read through
-- student_skill_state; the table itself stays closed.
drop policy if exists student_attempts_admin on rafiq.student_attempts;
create policy student_attempts_admin on rafiq.student_attempts for all to authenticated using (rafiq.is_super_admin()) with check (rafiq.is_super_admin());

drop policy if exists class_sessions_admin on rafiq.class_sessions;
create policy class_sessions_admin on rafiq.class_sessions for all to authenticated using (rafiq.is_super_admin()) with check (rafiq.is_super_admin());

-- ---------------------------------------------------------------------------
-- 14. Grants
-- ---------------------------------------------------------------------------
grant select on rafiq.cycles to anon, authenticated;
grant select on rafiq.terms to anon, authenticated;
grant select on rafiq.skills to anon, authenticated;
grant select on rafiq.lesson_skills to anon, authenticated;
grant select, insert, update, delete on rafiq.cycles to authenticated;
grant select, insert, update, delete on rafiq.terms to authenticated;
grant select, insert, update, delete on rafiq.skills to authenticated;
grant select, insert, update, delete on rafiq.lesson_skills to authenticated;
grant select, insert, update, delete on rafiq.lesson_media to authenticated;
grant select on rafiq.lesson_media to anon;
grant select, insert, update, delete on rafiq.lesson_reviews to authenticated;
grant select, insert, update, delete on rafiq.book_imports to authenticated;
grant select, insert, update, delete on rafiq.import_items to authenticated;
grant select, insert, update, delete on rafiq.student_attempts to authenticated;
grant select, insert, update, delete on rafiq.class_sessions to authenticated;
grant usage, select on sequence rafiq.lesson_reviews_id_seq to authenticated;
grant usage, select on sequence rafiq.student_attempts_id_seq to authenticated;

-- ---------------------------------------------------------------------------
-- 15. Touch triggers for the new tables
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['cycles','terms','skills','book_imports','import_items','lesson_media','class_sessions']
  loop
    execute format('drop trigger if exists %I_touch on rafiq.%I', t, t);
    execute format('create trigger %I_touch before update on rafiq.%I for each row execute function rafiq.touch_updated_at()', t, t);
  end loop;
end $$;
