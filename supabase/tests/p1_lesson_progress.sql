-- Rafiq · P1 regression: lesson progress identity (F1 + F2).
--
-- Runs after the migrations in supabase/tests/run_local.sh. Every block raises
-- on failure. Anonymous role = no request.jwt.claims set; a signed-in identity
-- is faked by setting the claims sub to the matching auth.users id.

\set ON_ERROR_STOP on

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- 1. Fixtures: one lesson chain, one parent, two linked learners.
-- ---------------------------------------------------------------------------
with u as (
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at)
  values
    ('00000000-0000-0000-0000-000000000000', 'a1000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'p1-parent@rafiq.test', 'x', now(), now(), now()),
    ('00000000-0000-0000-0000-000000000000', 'a1000000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'p1-student-a@rafiq.test', 'x', now(), now(), now()),
    ('00000000-0000-0000-0000-000000000000', 'a1000000-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'p1-student-b@rafiq.test', 'x', now(), now(), now())
  returning id
)
select from u;

insert into rafiq.parent_accounts (auth_user_id, full_name, email)
values ('a1000000-0000-0000-0000-000000000001', 'ولي أمر الاختبار', 'p1-parent@rafiq.test');

insert into rafiq.student_accounts (auth_user_id, parent_id, full_name, level_id, invite_code)
select 'a1000000-0000-0000-0000-000000000002'::uuid, p.id, 'الطالب أ', null::uuid, 'p1codeAA'
from rafiq.parent_accounts p where p.email = 'p1-parent@rafiq.test'
union all
select 'a1000000-0000-0000-0000-000000000003'::uuid, p.id, 'الطالب ب', null::uuid, 'p1codeBB'
from rafiq.parent_accounts p where p.email = 'p1-parent@rafiq.test';

with chain as (
  insert into rafiq.academic_years (name) values ('2026') returning id
), lvl as (
  insert into rafiq.levels (year_id, name) select id, 'المستوى 1' from chain returning id
), sub as (
  insert into rafiq.subjects (level_id, name) select id, 'الرياضيات' from lvl returning id
), unt as (
  insert into rafiq.units (subject_id, title) select id, 'الوحدة 1' from sub returning id
)
insert into rafiq.lessons (unit_id, slug, title, status)
select id, 'p1-lesson-' || gen_random_uuid()::text, 'درس الاختبار', 'published' from unt
returning id;

-- a second, independent lesson for merge cases
with sub as (
  select s.id
  from rafiq.subjects s
  join rafiq.levels l on l.id = s.level_id
  join rafiq.academic_years y on y.id = l.year_id
  where s.name = 'الرياضيات' and y.name = '2026'
), unt as (
  insert into rafiq.units (subject_id, title) select id, 'الوحدة 2' from sub returning id
)
insert into rafiq.lessons (unit_id, slug, title, status)
select id, 'p1-lesson2-' || gen_random_uuid()::text, 'درس الاختبار 2', 'published' from unt
returning id;

create temp table p1_ids as
select
  (select id from rafiq.student_accounts where invite_code = 'p1codeAA') as student_a_id,
  (select id from rafiq.student_accounts where invite_code = 'p1codeBB') as student_b_id,
  (select (array_agg(id order by created_at))[1] from rafiq.lessons) as lesson_1_id,
  (select (array_agg(id order by created_at desc))[1] from rafiq.lessons) as lesson_2_id;

-- ---------------------------------------------------------------------------
-- 2. Helpers.
-- ---------------------------------------------------------------------------
create or replace function p1_as(uid uuid) returns void
language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, false);
$$;

create or replace function p1_as_anon() returns void
language sql as $$
  select set_config('request.jwt.claims', '{"role":"anon"}', false);
$$;

create or replace function p1_progress_count(p_key text) returns int
language sql security definer as $$
  select count(*) from rafiq.lesson_progress where student_key = p_key
$$;

-- ---------------------------------------------------------------------------
-- 3. F2: anon cannot create progress under a student's key.
-- ---------------------------------------------------------------------------
do $$
declare r record; v_id uuid; v_lesson uuid;
begin
  select student_a_id, lesson_1_id into v_id, v_lesson from p1_ids;
  perform p1_as_anon();
  begin
    -- after 0013 the call may succeed, but only into the guest namespace
    perform rafiq.save_lesson_progress(v_lesson, v_id::text, 5, 10, true);
  exception when others then
    if sqlerrm <> 'not_your_progress' and sqlerrm <> 'invalid_student_key' then
      raise exception 'F2: unexpected error %', sqlerrm;
    end if;
  end;
  if (select count(*) from rafiq.lesson_progress where student_key = v_id::text) <> 0 then
    raise exception 'F2: a student-keyed row appeared after an anon save';
  end if;
  raise notice 'ok: F2 anon cannot create student progress';
end;
$$;

-- ---------------------------------------------------------------------------
-- 4. F1: anon cannot read progress under a student's key.
-- ---------------------------------------------------------------------------
do $$
declare v_id uuid; v_lesson uuid;
begin
  select student_a_id, lesson_2_id into v_id, v_lesson from p1_ids;
  -- seed progress as the student himself, signed in
  perform p1_as('a1000000-0000-0000-0000-000000000002'::uuid);
  perform rafiq.save_lesson_progress(v_lesson, v_id::text, 7, 10, true);
  if not exists (select 1 from rafiq.lesson_progress where student_key = v_id::text and score = 7) then
    raise exception 'seed failed: the signed-in learner save did not land';
  end if;

  -- anon may hold its own guest rows, but the student's row must not appear
  perform p1_as_anon();
  if exists (
    select 1 from rafiq.lesson_progress_for(v_id::text)
    where lesson_id = v_lesson and score = 7 and max_score = 10 and passed
  ) then
    raise exception 'F1: anon read a student''s progress';
  end if;
  raise notice 'ok: F1 anon cannot read student progress';
end;
$$;

-- ---------------------------------------------------------------------------
-- 5. Cross-student isolation: a signed-in learner cannot read or write
--    another learner's key.
-- ---------------------------------------------------------------------------
do $$
declare v_b uuid; v_lesson uuid;
begin
  select student_b_id, lesson_2_id into v_b, v_lesson from p1_ids;
  perform p1_as('a1000000-0000-0000-0000-000000000002'::uuid); -- student A signed in

  begin
    perform rafiq.save_lesson_progress(v_lesson, v_b::text, 9, 10, true);
    raise exception 'isolation: student A wrote with student B''s key';
  exception when others then
    if sqlerrm <> 'not_your_progress' then raise exception 'isolation: unexpected error %', sqlerrm; end if;
  end;

  begin
    perform count(*) from rafiq.lesson_progress_for(v_b::text);
    raise exception 'isolation: student A read student B''s key without an error';
  exception when others then
    if sqlerrm <> 'not_your_progress' then raise exception 'isolation read: unexpected error %', sqlerrm; end if;
  end;

  if exists (select 1 from rafiq.lesson_progress where student_key = v_b::text) then
    raise exception 'isolation: student B has rows he never wrote';
  end if;
  raise notice 'ok: cross-student isolation';
end;
$$;

-- ---------------------------------------------------------------------------
-- 6. The learner experience keeps working: own key round-trips.
-- ---------------------------------------------------------------------------
do $$
declare v_a uuid; v_lesson uuid; r record;
begin
  select student_a_id, lesson_2_id into v_a, v_lesson from p1_ids;
  perform p1_as('a1000000-0000-0000-0000-000000000002'::uuid);
  perform rafiq.save_lesson_progress(v_lesson, v_a::text, 8, 10, true);
  select * into r from rafiq.lesson_progress_for(v_a::text) where lesson_id = v_lesson;
  if not found or r.score <> 8 or r.passed is not true then
    raise exception 'roundtrip: the learner cannot read back his own save';
  end if;
  raise notice 'ok: signed-in learner round-trip';
end;
$$;

-- ---------------------------------------------------------------------------
-- 7. Pre-link progress survives: a guest row is claimed into the account on
--    sign-in, the claimed history keeps its attempts, and a second claim of
--    the same device key changes nothing.
-- ---------------------------------------------------------------------------
do $$
declare v_a uuid; v_lesson uuid; v_device text := 'dev0001-' || gen_random_uuid()::text;
        r record; v_claimed int;
begin
  select student_a_id, lesson_1_id into v_a, v_lesson from p1_ids;

  -- the device used the lesson before the account existed
  perform p1_as_anon();
  perform rafiq.save_lesson_progress(v_lesson, v_device, 4, 10, false, 'questions');
  if not exists (
    select 1 from rafiq.lesson_progress where student_key = 'guest:' || v_device and score = 4
  ) then
    raise exception 'guest: the anonymous save did not land in the guest namespace';
  end if;

  -- the learner signs in and the client claims that device key once
  perform p1_as('a1000000-0000-0000-0000-000000000002'::uuid);
  v_claimed := rafiq.claim_progress(v_device);
  if v_claimed <> 1 then
    raise exception 'claim: expected 1 claimed row, got %', v_claimed;
  end if;

  select * into r from rafiq.lesson_progress_for(v_device) where lesson_id = v_lesson;
  if not found or r.score <> 4 or r.attempts <> 1 then
    raise exception 'claim: the account cannot read the pre-link row (score %, attempts %)',
      r.score, r.attempts;
  end if;

  -- the first save after sign-in adds exactly one attempt to the claimed history
  perform rafiq.save_lesson_progress(v_lesson, v_a::text, 6, 10, true);
  select * into r from rafiq.lesson_progress_for(v_a::text) where lesson_id = v_lesson;
  if not found or r.score <> 6 or r.passed is not true or r.attempts <> 2 then
    raise exception 'claim: merged row is wrong (score %, attempts %)', r.score, r.attempts;
  end if;

  if exists (select 1 from rafiq.lesson_progress where student_key = 'guest:' || v_device) then
    raise exception 'claim: the device rows were left behind';
  end if;

  -- signing out and back in does not claim twice
  if rafiq.claim_progress(v_device) <> 0 then
    raise exception 'claim: a second claim reported rows';
  end if;
  select * into r from rafiq.lesson_progress_for(v_a::text) where lesson_id = v_lesson;
  if r.attempts <> 2 then
    raise exception 'claim: a second claim changed the history (attempts %)', r.attempts;
  end if;

  raise notice 'ok: device claim and guest namespace';
end;
$$;

-- ---------------------------------------------------------------------------
-- 8. Parent preview is quarantined: a signed-in parent cannot touch student rows.
-- ---------------------------------------------------------------------------
do $$
declare v_a uuid; v_lesson uuid; v_rows int;
begin
  select student_a_id, lesson_2_id into v_a, v_lesson from p1_ids;
  perform p1_as('a1000000-0000-0000-0000-000000000001'::uuid);
  perform rafiq.save_lesson_progress(v_lesson, v_a::text, 10, 10, true);
  if exists (select 1 from rafiq.lesson_progress where student_key = v_a::text and score = 10 and max_score = 10) then
    raise exception 'parent: a signed-in parent wrote into a student key';
  end if;
  if exists (
    select 1 from rafiq.lesson_progress_for(v_a::text)
    where lesson_id = v_lesson and score in (7, 8)
  ) then
    raise exception 'parent: a signed-in parent read a student key';
  end if;
  if not exists (select 1 from rafiq.lesson_progress where student_key = 'user:a1000000-0000-0000-0000-000000000001') then
    raise exception 'parent: the preview save did not land in the user sandbox';
  end if;
  raise notice 'ok: parent preview quarantined';
end;
$$;

-- ---------------------------------------------------------------------------
-- 9. Structural regressions: grants, search_path and default privileges.
-- ---------------------------------------------------------------------------
do $$
declare v_leak text; v_missing_search text; v_acl int;
begin
  -- the internal helpers are not executable by client roles
  select string_agg(p.oid::regprocedure::text, ', ') into v_leak
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'rafiq'
    and p.proname in ('progress_key_for', 'claim_progress_rows')
    and (has_function_privilege('anon', p.oid, 'execute')
      or has_function_privilege('authenticated', p.oid, 'execute'));
  if v_leak is not null then
    raise exception 'internal progress helpers are executable by client roles: %', v_leak;
  end if;

  -- the four functions rewritten by 0013 pin their search_path (F4 for this migration)
  select string_agg(p.oid::regprocedure::text, ', ') into v_missing_search
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'rafiq' and p.proname in
      ('lesson_progress_for', 'save_lesson_progress', 'progress_key_for', 'claim_progress_rows')
    and p.prosecdef
    and not exists (
      select 1 from pg_catalog.unnest(p.proconfig) as c where c like 'search_path=%'
    );
  if v_missing_search is not null then
    raise exception 'security definer function(s) without a pinned search_path: %', v_missing_search;
  end if;

  -- Future functions do not inherit a public execute grant (F5). Tested on a
  -- real function: a pg_default_acl row alone would not prove the property,
  -- and a per-schema revoke of the implicit grant silently does nothing.
  create or replace function rafiq.zz_default_acl_probe() returns int
  language sql as 'select 1';
  if has_function_privilege('anon', 'rafiq.zz_default_acl_probe()', 'execute')
     or has_function_privilege('authenticated', 'rafiq.zz_default_acl_probe()', 'execute') then
    drop function rafiq.zz_default_acl_probe();
    raise exception 'F5: a new rafiq function is executable by client roles';
  end if;
  drop function rafiq.zz_default_acl_probe();

  raise notice 'ok: grants, search_path and default privileges';
end;
$$;
