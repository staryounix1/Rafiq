-- Rafiq · P5 regression: admin read hardening + progress reliability (0016).
--
-- Reproduces what 0016 closes, then proves it fails:
--   * anon reads the skill map of a draft lesson;
--   * a learner writes progress for an unpublished lesson;
--   * a client stores a million-point max_score or a 40 KB answers blob;
--   * a lesson replayed twice keeps its old updated_at (stale parent reports);
--   * concurrent save attempts on one row collide instead of merging.
--
-- Runs after p4_attempt_integrity.sql and reuses the p3 fixtures by slug.
-- Roles: anon = no claims, authenticated = signed-in JWT claims.

\set ON_ERROR_STOP on

-- ---------------------------------------------------------------------------
-- 0. Helpers (0013 revoked the default EXECUTE grant).
-- ---------------------------------------------------------------------------
create or replace function p5_assert(p_ok boolean, p_msg text)
returns void
language plpgsql
as $$
begin
  if p_ok is not true then
    raise exception 'FAILED: %', p_msg;
  end if;
  raise notice 'ok: %', p_msg;
end $$;

create or replace function p5_error(p_sql text)
returns text
language plpgsql
as $$
begin
  execute p_sql;
  return 'none';
exception when others then
  return sqlstate || ':' || sqlerrm;
end $$;

create or replace function p5_as(p_uid uuid)
returns void
language sql
as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, false);
$$;

create or replace function p5_as_anon()
returns void
language sql
as $$
  select set_config('request.jwt.claims', '{"role":"anon"}', false);
$$;

grant execute on function p5_assert(boolean, text) to authenticated, anon;
grant execute on function p5_error(text) to authenticated, anon;
grant execute on function p5_as(uuid) to authenticated, anon;
grant execute on function p5_as_anon() to authenticated, anon;

-- ---------------------------------------------------------------------------
-- 1. Fixtures: a second skill, linked to the published and the draft lesson.
-- ---------------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from rafiq.lessons where slug = 'p3-lesson-a') then
    raise exception 'p5 needs the p3 fixtures (run p3_curriculum.sql first)';
  end if;
end $$;

insert into rafiq.skills (subject_id, code, name)
select s.id, 'SK-2', 'مهارة المسودة'
from rafiq.subjects s
join rafiq.units u on u.subject_id = s.id
join rafiq.lessons l on l.unit_id = u.id
where l.slug = 'p3-lesson-a-draft'
on conflict (subject_id, name) do nothing;

insert into rafiq.lesson_skills (lesson_id, skill_id)
select l.id, sk.id
from rafiq.lessons l
join rafiq.units u on u.id = l.unit_id
join rafiq.skills sk on sk.subject_id = u.subject_id and sk.name = 'مهارة المسودة'
where l.slug = 'p3-lesson-a-draft'
on conflict do nothing;

-- ---------------------------------------------------------------------------
-- 2. lesson_skills: draft links are super-admin only, published links stay.
-- ---------------------------------------------------------------------------
do $$
declare
  v_admin uuid := 'b3000000-0000-0000-0000-000000000001';
  v_student uuid := 'b3000000-0000-0000-0000-000000000002';
  v_anon_grants int;
  v_err text;
  v_visible int;
  v_expect int;
begin
  select count(*) into v_anon_grants
  from information_schema.role_table_grants
  where table_schema = 'rafiq' and table_name = 'lesson_skills' and grantee = 'anon';
  perform p5_assert(v_anon_grants = 0, 'anon holds no direct grant on lesson_skills');

  select count(*) into v_expect
  from rafiq.lesson_skills ls
  join rafiq.lessons l on l.id = ls.lesson_id
  where l.status = 'published';

  begin
    set local role anon;
    perform p5_as_anon();
    select count(*) into v_anon_grants from rafiq.lesson_skills;
    raise exception 'anon read % lesson_skills rows directly', v_anon_grants;
  exception when insufficient_privilege then
    v_err := sqlstate;
  end;
  reset role;
  perform p5_assert(v_err = '42501', 'anon cannot read lesson_skills at all');

  set local role authenticated;
  perform p5_as(v_student);
  select count(*) into v_visible from rafiq.lesson_skills;
  reset role;
  perform p5_assert(v_visible = v_expect,
    format('a signed-in learner sees only published skill links (%s of %s)', v_visible, v_expect));

  set local role authenticated;
  perform p5_as(v_admin);
  select count(*) into v_visible from rafiq.lesson_skills;
  reset role;
  perform p5_assert(v_visible > v_expect,
    format('a super admin still sees draft skill links (%s rows)', v_visible));
end $$;

-- ---------------------------------------------------------------------------
-- 3. save_lesson_progress: published only, bounded, updated_at honest.
-- ---------------------------------------------------------------------------
do $$
declare
  v_lesson uuid := (select id from rafiq.lessons where slug = 'p3-lesson-a');
  v_draft uuid := (select id from rafiq.lessons where slug = 'p3-lesson-a-draft');
  v_admin uuid := 'b3000000-0000-0000-0000-000000000001';
  v_err text;
  v_updated_before timestamptz;
  v_updated_after timestamptz;
  v_row record;
  i int;
begin
  set local role anon;
  perform p5_as_anon();

  -- (a) A draft lesson cannot collect learner progress.
  v_err := p5_error(format(
    $sql$select rafiq.save_lesson_progress(%L::uuid, 'device-p5-0001', 1, 1, true, 'result', '[]'::jsonb, null)$sql$,
    v_draft));
  reset role;
  perform p5_assert(v_err like '%lesson_not_published%', format('progress for a draft lesson is rejected (got %s)', v_err));

  -- (b) The published lesson still saves, and the write is merged not duplicated.
  set local role anon;
  perform p5_as_anon();
  perform rafiq.save_lesson_progress(v_lesson, 'device-p5-0001', 5, 5, true, 'result', '[]'::jsonb, 'متعلم تجريبي');
  reset role;

  select updated_at into v_updated_before
  from rafiq.lesson_progress where lesson_id = v_lesson and student_key = 'guest:device-p5-0001';

  perform pg_sleep(0.05);

  set local role anon;
  perform p5_as_anon();
  perform rafiq.save_lesson_progress(v_lesson, 'device-p5-0001', 3, 5, false, 'result', '[]'::jsonb, null);
  reset role;

  select * into v_row
  from rafiq.lesson_progress where lesson_id = v_lesson and student_key = 'guest:device-p5-0001';
  perform p5_assert(v_row.attempts = 2, 'a second save merges into the same row');
  perform p5_assert(v_row.updated_at > v_updated_before, 'updated_at moves on every save');
  perform p5_assert(v_row.score = 5, 'the worse replay does not lower the score');

  -- (c) A score above the maximum is clamped, not stored.
  set local role anon;
  perform p5_as_anon();
  perform rafiq.save_lesson_progress(v_lesson, 'device-p5-0002', 50, 5, true, 'result', '[]'::jsonb, null);
  reset role;

  select * into v_row
  from rafiq.lesson_progress where lesson_id = v_lesson and student_key = 'guest:device-p5-0002';
  perform p5_assert(v_row.score = 5 and v_row.max_score = 5, 'score cannot exceed max_score');

  -- (d) Absurd bounds and oversized payloads are refused.
  set local role anon;
  perform p5_as_anon();

  v_err := p5_error(format(
    $sql$select rafiq.save_lesson_progress(%L::uuid, 'device-p5-0003', 1, 1000000, true, 'result', '[]'::jsonb, null)$sql$,
    v_lesson));
  perform p5_assert(v_err like '%invalid_max_score%', 'a million-point max_score is refused');

  v_err := p5_error(format(
    $sql$select rafiq.save_lesson_progress(%L::uuid, 'device-p5-0003', 1, 1, true, 'result', %L::jsonb, null)$sql$,
    v_lesson, (select jsonb_agg(repeat('x', 200)) from generate_series(1, 300))));
  perform p5_assert(v_err like '%answers_too_large%', 'a 60 KB answers payload is refused');

  v_err := p5_error(format(
    $sql$select rafiq.save_lesson_progress('00000000-0000-0000-0000-000000000000'::uuid, 'device-p5-0003', 1, 1, true, 'result', '[]'::jsonb, null)$sql$));
  perform p5_assert(v_err like '%lesson_not_found%', 'an unknown lesson is refused');

  v_err := p5_error(format(
    $sql$select rafiq.save_lesson_progress(%L::uuid, 'short', 1, 1, true, 'result', '[]'::jsonb, null)$sql$,
    v_lesson));
  perform p5_assert(v_err like '%invalid_student_key%', 'a short device key is refused');

  -- (e) Free text is truncated instead of stored unbounded.
  perform rafiq.save_lesson_progress(v_lesson, 'device-p5-0004', 1, 2, false,
    repeat('s', 80), '[]'::jsonb, repeat('n', 200));
  reset role;

  select * into v_row
  from rafiq.lesson_progress where lesson_id = v_lesson and student_key = 'guest:device-p5-0004';
  perform p5_assert(length(v_row.stage) = 40 and length(v_row.student_name) = 80,
    'stage and student_name are truncated to their limits');

  -- (f) A burst of saves on one row never leaves a duplicate behind.
  set local role anon;
  perform p5_as_anon();
  for i in 1..10 loop
    perform rafiq.save_lesson_progress(v_lesson, 'device-p5-0005', i % 4, 4, true, 'result', '[]'::jsonb, null);
  end loop;
  reset role;

  select count(*) into i
  from rafiq.lesson_progress where lesson_id = v_lesson and student_key = 'guest:device-p5-0005';
  perform p5_assert(i = 1, 'ten saves on one row leave exactly one row');

  -- (g) A super admin may preview a draft lesson and keep its progress.
  set local role authenticated;
  perform p5_as(v_admin);
  perform rafiq.save_lesson_progress(v_draft, 'admin-preview-p5', 1, 1, true, 'result', '[]'::jsonb, null);
  reset role;
  perform p5_assert(
    exists (select 1 from rafiq.lesson_progress where lesson_id = v_draft and student_key <> ''),
    'a super admin can still save progress on a draft lesson');
end $$;

-- ---------------------------------------------------------------------------
-- 4. is_super_admin keeps working after the search_path change.
-- ---------------------------------------------------------------------------
do $$
declare
  v_admin uuid := 'b3000000-0000-0000-0000-000000000001';
  v_student uuid := 'b3000000-0000-0000-0000-000000000002';
begin
  perform p5_as(v_admin);
  perform p5_assert(rafiq.is_super_admin() is true, 'is_super_admin() is true for the admin');
  perform p5_as(v_student);
  perform p5_assert(rafiq.is_super_admin() is false, 'is_super_admin() is false for a learner');
  perform p5_as_anon();
  perform p5_assert(rafiq.is_super_admin() is false, 'is_super_admin() is false for anon');
end $$;
