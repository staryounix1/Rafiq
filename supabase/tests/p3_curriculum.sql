-- Rafiq · P3 regression: curriculum platform (0014).
--
-- Covers the parts that can quietly go wrong: the cycle/term hierarchy, the
-- review→publish gate, the import dedupe, the learner's level-scoped catalog,
-- attempt tracking, progress surviving a new school year, and RLS.
--
-- Every block raises on failure. Anonymous role = no claims; a signed-in
-- identity is faked by setting the claims sub to the matching auth.users id.

\set ON_ERROR_STOP on

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- 1. Fixtures
-- ---------------------------------------------------------------------------
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at)
values
  ('00000000-0000-0000-0000-000000000000', 'b3000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'p3-admin@rafiq.test', 'x', now(), now(), now()),
  ('00000000-0000-0000-0000-000000000000', 'b3000000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'p3-student-a@rafiq.test', 'x', now(), now(), now()),
  ('00000000-0000-0000-0000-000000000000', 'b3000000-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'p3-student-b@rafiq.test', 'x', now(), now(), now())
on conflict (id) do nothing;

insert into rafiq.profiles (id, email, display_name, is_super_admin)
values ('b3000000-0000-0000-0000-000000000001', 'p3-admin@rafiq.test', 'مدير الاختبار', true)
on conflict (id) do nothing;

insert into rafiq.parent_accounts (auth_user_id, full_name, email)
values ('b3000000-0000-0000-0000-000000000001', 'ولي أمر P3', 'p3-parent@rafiq.test');

-- Year + two levels in two different cycles.
with y as (
  insert into rafiq.academic_years (name, starts_on, ends_on)
  values ('2027-2028', '2027-09-01', '2028-06-30')
  returning id
)
insert into rafiq.levels (year_id, name, stage, sort)
select y.id, v.name, v.stage, v.sort
from y, (values ('الأولى ابتدائي', 'ابتدائي', 1), ('الثانية إعدادي', 'إعدادي', 2)) as v(name, stage, sort);

insert into rafiq.terms (year_id, name, code, sort)
select y.id, v.name, v.code, v.sort
from rafiq.academic_years y,
     (values ('الدورة الأولى', 'S1', 1), ('الدورة الثانية', 'S2', 2)) as v(name, code, sort)
where y.name = '2027-2028';

insert into rafiq.subjects (level_id, name, icon, tone, sort)
select l.id, v.name, v.icon, v.tone, v.sort
from rafiq.levels l
join (values
  ('الأولى ابتدائي', 'اللغة العربية', 'book', 'sky', 1),
  ('الثانية إعدادي', 'الرياضيات', 'calculator', 'mint', 1)
) as v(level_name, name, icon, tone, sort) on v.level_name = l.name;

insert into rafiq.units (subject_id, title, term_id, sort)
select s.id, 'الوحدة الأولى', t.id, 1
from rafiq.subjects s
join rafiq.levels l on l.id = s.level_id
join rafiq.terms t on t.year_id = l.year_id and t.code = 'S1';

insert into rafiq.lessons (unit_id, slug, title, summary, status, published_version, published_at)
select u.id, 'p3-lesson-a', 'درس العربية', 'درس منشور للمستوى الأول', 'published', 1, now()
from rafiq.units u join rafiq.subjects s on s.id = u.subject_id
where s.name = 'اللغة العربية'
  and s.level_id = (select id from rafiq.levels where name = 'الأولى ابتدائي');

insert into rafiq.lessons (unit_id, slug, title, status)
select u.id, 'p3-lesson-a-draft', 'درس مسودة', 'draft'
from rafiq.units u join rafiq.subjects s on s.id = u.subject_id
where s.name = 'اللغة العربية'
  and s.level_id = (select id from rafiq.levels where name = 'الأولى ابتدائي');

insert into rafiq.lessons (unit_id, slug, title, summary, status, published_version, published_at)
select u.id, 'p3-lesson-b', 'درس الرياضيات', 'درس منشور للمستوى الثاني', 'published', 1, now()
from rafiq.units u join rafiq.subjects s on s.id = u.subject_id
where s.name = 'الرياضيات'
  and s.level_id = (select id from rafiq.levels where name = 'الثانية إعدادي');

-- A second subject for level 1 whose lesson is ready for the workflow test.
insert into rafiq.subjects (level_id, name, sort)
select id, 'النشاط العلمي', 2 from rafiq.levels where name = 'الأولى ابتدائي';

insert into rafiq.units (subject_id, title, sort)
select s.id, 'الوحدة الأولى', 1
from rafiq.subjects s
join rafiq.levels l on l.id = s.level_id
join rafiq.academic_years y on y.id = l.year_id
where s.name = 'النشاط العلمي' and y.name = '2027-2028';

insert into rafiq.lessons (unit_id, slug, title, status)
select u.id, 'p3-workflow', 'درس للاعتماد', 'draft'
from rafiq.units u
join rafiq.subjects s on s.id = u.subject_id
join rafiq.levels l on l.id = s.level_id
join rafiq.academic_years y on y.id = l.year_id
where s.name = 'النشاط العلمي' and y.name = '2027-2028';

insert into rafiq.skills (subject_id, code, name)
select s.id, 'SK-1', 'التمييز بين الأصوات'
from rafiq.subjects s
where s.name = 'اللغة العربية'
  and s.level_id = (select id from rafiq.levels where name = 'الأولى ابتدائي');

insert into rafiq.lesson_skills (lesson_id, skill_id)
select l.id, sk.id
from rafiq.lessons l
join rafiq.units u on u.id = l.unit_id
join rafiq.skills sk on sk.subject_id = u.subject_id
where l.slug = 'p3-lesson-a';

insert into rafiq.questions (lesson_id, type, prompt, options, answer, points, difficulty, skill_id, status)
select l.id, 'mcq', 'اختر الصوت الأول', '["ب","ت"]'::jsonb, '0'::jsonb, 1, 'medium', sk.id, 'approved'
from rafiq.lessons l
join rafiq.units u on u.id = l.unit_id
join rafiq.skills sk on sk.subject_id = u.subject_id
where l.slug = 'p3-lesson-a';

-- Learners, each on a different level.
insert into rafiq.student_accounts (auth_user_id, parent_id, full_name, level_id, invite_code)
select 'b3000000-0000-0000-0000-000000000002'::uuid, p.id, 'تلميذ أ',
       (select id from rafiq.levels where name = 'الأولى ابتدائي'), 'p3codeAA'
from rafiq.parent_accounts p where p.email = 'p3-parent@rafiq.test';

insert into rafiq.student_accounts (auth_user_id, parent_id, full_name, level_id, invite_code)
select 'b3000000-0000-0000-0000-000000000003'::uuid, p.id, 'تلميذ ب',
       (select id from rafiq.levels where name = 'الثانية إعدادي'), 'p3codeBB'
from rafiq.parent_accounts p where p.email = 'p3-parent@rafiq.test';

create temp table p3_ids as
select
  (select id from rafiq.lessons where slug = 'p3-lesson-a') as lesson_a,
  (select id from rafiq.lessons where slug = 'p3-lesson-a-draft') as lesson_a_draft,
  (select id from rafiq.lessons where slug = 'p3-lesson-b') as lesson_b,
  (select id from rafiq.lessons where slug = 'p3-workflow') as lesson_workflow,
  (select q.id from rafiq.questions q
    join rafiq.lessons l on l.id = q.lesson_id
    where l.slug = 'p3-lesson-a' limit 1) as question_1,
  (select id from rafiq.student_accounts where invite_code = 'p3codeAA') as student_a,
  (select id from rafiq.student_accounts where invite_code = 'p3codeBB') as student_b;

-- ---------------------------------------------------------------------------
-- 2. Identity helpers
-- ---------------------------------------------------------------------------
create or replace function p3_as(uid uuid) returns void
language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, false);
$$;

create or replace function p3_as_anon() returns void
language sql as $$
  select set_config('request.jwt.claims', '{"role":"anon"}', false);
$$;

select p3_as('b3000000-0000-0000-0000-000000000001');

-- ---------------------------------------------------------------------------
-- 3. Hierarchy: cycle from stage, terms wired to units
-- ---------------------------------------------------------------------------
do $$
declare v_cycle text; v_term text;
begin
  select c.stage into v_cycle
  from rafiq.levels l join rafiq.cycles c on c.id = l.cycle_id
  where l.name = 'الثانية إعدادي';

  if v_cycle is distinct from 'إعدادي' then
    raise exception 'cycle not derived from stage (got %)', v_cycle;
  end if;

  select t.code into v_term
  from rafiq.units u join rafiq.terms t on t.id = u.term_id
  join rafiq.subjects s on s.id = u.subject_id
  where s.name = 'اللغة العربية';

  if v_term is distinct from 'S1' then
    raise exception 'unit not linked to a term (got %)', v_term;
  end if;

  raise notice 'ok: year → cycle → level → subject → term → unit chain';
end $$;

-- ---------------------------------------------------------------------------
-- 4. Review gate: nothing publishes without approval
-- ---------------------------------------------------------------------------
do $$
declare v_result text; v_version int; v_status text; v_versions int;
begin
  begin
    perform rafiq.publish_lesson((select lesson_workflow from p3_ids));
    v_result := 'published';
  exception when others then
    v_result := sqlerrm;
  end;
  if v_result <> 'not_approved' then
    raise exception 'draft lesson published without approval (got %)', v_result;
  end if;

  v_status := rafiq.submit_lesson_for_review((select lesson_workflow from p3_ids), 'جاهز');
  if v_status <> 'in_review' then
    raise exception 'submit returned %', v_status;
  end if;

  v_status := rafiq.approve_lesson((select lesson_workflow from p3_ids), 'مقبول');
  if v_status <> 'approved' then
    raise exception 'approve returned %', v_status;
  end if;

  v_version := rafiq.publish_lesson((select lesson_workflow from p3_ids), 'نشر');
  if v_version <> 1 then
    raise exception 'first publish returned version %', v_version;
  end if;

  select status into v_status from rafiq.lessons where id = (select lesson_workflow from p3_ids);
  if v_status <> 'published' then
    raise exception 'lesson status after publish = %', v_status;
  end if;

  select count(*) into v_versions from rafiq.lesson_versions where lesson_id = (select lesson_workflow from p3_ids);
  if v_versions <> 1 then
    raise exception 'expected 1 version snapshot, got %', v_versions;
  end if;

  -- A published lesson cannot be re-published without a fresh approval.
  begin
    perform rafiq.publish_lesson((select lesson_workflow from p3_ids));
    v_result := 'published';
  exception when others then
    v_result := sqlerrm;
  end;
  if v_result <> 'not_approved' then
    raise exception 're-publish without approval allowed (got %)', v_result;
  end if;

  raise notice 'ok: publish requires approval, version snapshot written';
end $$;

-- Reject returns a lesson to draft.
do $$
declare v_status text;
begin
  update rafiq.lessons set status = 'ai_draft' where id = (select lesson_a_draft from p3_ids);
  perform rafiq.submit_lesson_for_review((select lesson_a_draft from p3_ids));
  v_status := rafiq.reject_lesson((select lesson_a_draft from p3_ids), 'يحتاج تعديل');
  if v_status <> 'draft' then
    raise exception 'reject returned %', v_status;
  end if;
  raise notice 'ok: reject returns the lesson to draft';
end $$;

-- ---------------------------------------------------------------------------
-- 5. Import dedupe: the same file twice is refused by the database
-- ---------------------------------------------------------------------------
do $$
declare v_result text;
begin
  insert into rafiq.book_imports (title, file_name, file_hash)
  values ('كتاب العربية', 'ar.pdf', 'hash-abc');

  begin
    insert into rafiq.book_imports (title, file_name, file_hash)
    values ('كتاب العربية (نسخة)', 'ar-copy.pdf', 'hash-abc');
    v_result := 'inserted';
  exception when unique_violation then
    v_result := 'duplicate';
  end;

  if v_result <> 'duplicate' then
    raise exception 'duplicate book was not detected (got %)', v_result;
  end if;

  insert into rafiq.import_items (import_id, kind, title, position, page_from, page_to)
  select id, 'unit', 'الوحدة الأولى', 1, 4, 20 from rafiq.book_imports where file_hash = 'hash-abc';

  raise notice 'ok: duplicate book refused, import items stored';
end $$;

-- ---------------------------------------------------------------------------
-- 6. Learner catalog is level-scoped and published-only
-- ---------------------------------------------------------------------------
select p3_as('b3000000-0000-0000-0000-000000000002');
do $$
declare v jsonb; v_count int;
begin
  v := rafiq.student_catalog();

  if (v->'level'->>'name') <> 'الأولى ابتدائي' then
    raise exception 'catalog level = %', v->'level'->>'name';
  end if;

  select count(*) into v_count
  from jsonb_array_elements(v->'subjects') s,
       jsonb_array_elements(s->'units') u,
       jsonb_array_elements(u->'lessons') l;

  -- Bouclier: lesson-a (published), lesson-workflow (published in block 4),
  -- plus the workflow lesson only if it belongs to this level — it does.
  if v_count < 2 then
    raise exception 'catalog returned % lessons', v_count;
  end if;

  if exists (
    select 1 from jsonb_array_elements(v->'subjects') s,
                  jsonb_array_elements(s->'units') u,
                  jsonb_array_elements(u->'lessons') l
    where l->>'slug' in ('p3-lesson-b', 'p3-lesson-a-draft')
  ) then
    raise exception 'catalog leaked another level or an unpublished lesson';
  end if;

  raise notice 'ok: learner sees own level, published lessons only';
end $$;

select p3_as('b3000000-0000-0000-0000-000000000003');
do $$
declare v jsonb; v_count int;
begin
  v := rafiq.student_catalog();
  select count(*) into v_count
  from jsonb_array_elements(v->'subjects') s,
       jsonb_array_elements(s->'units') u,
       jsonb_array_elements(u->'lessons') l;

  if v_count <> 1 then
    raise exception 'level-2 learner sees % lessons', v_count;
  end if;

  if (v->'subjects'->0->>'name') <> 'الرياضيات' then
    raise exception 'level-2 subject = %', v->'subjects'->0->>'name';
  end if;

  raise notice 'ok: each learner gets only their own level';
end $$;

-- ---------------------------------------------------------------------------
-- 7. Attempts and skill mastery
-- ---------------------------------------------------------------------------
select p3_as('b3000000-0000-0000-0000-000000000002');
do $$
declare v_skill record;
begin
  perform rafiq.record_student_attempt(
    (select lesson_a from p3_ids), (select question_1 from p3_ids), true, '{"choice":0}'::jsonb, 12);
  perform rafiq.record_student_attempt(
    (select lesson_a from p3_ids), (select question_1 from p3_ids), false, '{"choice":1}'::jsonb, 9);

  select * into v_skill from rafiq.student_skill_state() limit 1;
  if v_skill.attempts is distinct from 2 or v_skill.correct is distinct from 1 then
    raise exception 'skill state = %/%', v_skill.correct, v_skill.attempts;
  end if;
  if v_skill.mastery < 0 or v_skill.mastery > 1 then
    raise exception 'mastery out of range: %', v_skill.mastery;
  end if;

  raise notice 'ok: attempts recorded, mastery computed (% correct of %)', v_skill.correct, v_skill.attempts;
end $$;

select p3_as('b3000000-0000-0000-0000-000000000003');
do $$
declare v_count int;
begin
  select count(*) into v_count from rafiq.student_skill_state();
  if v_count <> 0 then
    raise exception 'another learner sees % skill rows', v_count;
  end if;

  select count(*) into v_count
  from rafiq.student_skill_state((select student_a::text from p3_ids));
  if v_count <> 0 then
    raise exception 'learner B read learner A mastery by passing p_learner (% rows)', v_count;
  end if;

  raise notice 'ok: attempts are isolated per learner, a supplied key is ignored';
end $$;

-- ---------------------------------------------------------------------------
-- 8. Progress survives a new school year
-- ---------------------------------------------------------------------------
select p3_as('b3000000-0000-0000-0000-000000000002');
do $$
declare v_before int; v_after int; v_score int; v_new int;
begin
  perform rafiq.save_lesson_progress((select lesson_a from p3_ids),
    (select student_a::text from p3_ids), 7, 10, true);

  select count(*) into v_before from rafiq.lesson_progress
  where student_key = (select student_a::text from p3_ids);

  -- The next school year: a fresh year and level with the same name.
  with y as (
    insert into rafiq.academic_years (name) values ('2028-2029') returning id
  )
  insert into rafiq.levels (year_id, name, stage)
  select id, 'الأولى ابتدائي', 'ابتدائي' from y;

  with lvl as (
    select l.id from rafiq.levels l join rafiq.academic_years y on y.id = l.year_id
    where y.name = '2028-2029'
  ), sub as (
    insert into rafiq.subjects (level_id, name) select id, 'اللغة العربية' from lvl returning id
  ), unt as (
    insert into rafiq.units (subject_id, title) select id, 'الوحدة الأولى' from sub returning id
  )
  insert into rafiq.lessons (unit_id, slug, title, status, published_version, published_at)
  select id, 'p3-lesson-next-year', 'درس العام القادم', 'published', 1, now() from unt;

  select count(*) into v_after from rafiq.lesson_progress
  where student_key = (select student_a::text from p3_ids);
  if v_after <> v_before then
    raise exception 'progress rows changed: % → %', v_before, v_after;
  end if;

  select score into v_score from rafiq.lesson_progress
  where student_key = (select student_a::text from p3_ids)
    and lesson_id = (select lesson_a from p3_ids);
  if v_score <> 7 then
    raise exception 'old lesson score = %', v_score;
  end if;

  -- The new year's lesson carries no progress for this learner.
  select count(*) into v_new
  from rafiq.lesson_progress p
  join rafiq.lessons l on l.id = p.lesson_id
  where l.slug = 'p3-lesson-next-year'
    and p.student_key = (select student_a::text from p3_ids);

  if v_new <> 0 then
    raise exception 'new-year lesson inherited % progress rows', v_new;
  end if;

  raise notice 'ok: progress kept on the old lesson, new year starts clean';
end $$;

-- ---------------------------------------------------------------------------
-- 9. RLS: reference data readable, writes admin-only
-- ---------------------------------------------------------------------------
select p3_as_anon();
set role anon;
do $$
declare v_count int; v_result text;
begin
  select count(*) into v_count from rafiq.cycles where active;
  if v_count < 3 then
    raise exception 'anon sees % cycles', v_count;
  end if;

  begin
    insert into rafiq.cycles (code, name) values ('p3-hack', 'اختراق');
    v_result := 'inserted';
  exception when insufficient_privilege then
    v_result := 'denied';
  end;

  if v_result <> 'denied' then
    raise exception 'anon wrote to cycles (got %)', v_result;
  end if;

  raise notice 'ok: anon reads cycles, cannot write';
end $$;
reset role;

select p3_as('b3000000-0000-0000-0000-000000000002');
set role authenticated;
do $$
declare v_result text;
begin
  begin
    insert into rafiq.cycles (code, name) values ('p3-student', 'طالب');
    v_result := 'inserted';
  exception when insufficient_privilege then
    v_result := 'denied';
  end;

  if v_result <> 'denied' then
    raise exception 'student wrote to cycles (got %)', v_result;
  end if;

  raise notice 'ok: student cannot write reference data';
end $$;
reset role;

-- ---------------------------------------------------------------------------
-- 10. Class sessions: one per class, day and subject
-- ---------------------------------------------------------------------------
select p3_as('b3000000-0000-0000-0000-000000000001');
do $$
declare v_result text; v_class uuid;
begin
  insert into rafiq.teacher_accounts (full_name, email) values ('أستاذ P3', 'p3-teacher@rafiq.test');
  insert into rafiq.teacher_classes (teacher_id, name)
  select id, 'القسم 1' from rafiq.teacher_accounts where email = 'p3-teacher@rafiq.test'
  returning id into v_class;

  insert into rafiq.class_sessions (class_id, session_date, lesson_id)
  values (v_class, current_date, (select lesson_a from p3_ids));

  begin
    insert into rafiq.class_sessions (class_id, session_date, lesson_id)
    values (v_class, current_date, (select lesson_a from p3_ids));
    v_result := 'inserted';
  exception when unique_violation then
    v_result := 'duplicate';
  end;

  if v_result <> 'duplicate' then
    raise exception 'two sessions for one class/day/subject (got %)', v_result;
  end if;

  raise notice 'ok: one session per class, day and subject';
end $$;

-- ---------------------------------------------------------------------------
-- 11. End-to-end content cycle
--     imported book → materialised draft → review gate → publish → learner sees it
-- ---------------------------------------------------------------------------
select p3_as('b3000000-0000-0000-0000-000000000001');
do $$
declare
  v_import uuid; v_unit uuid; v_lesson uuid; v_result text; v_version int;
  v_catalog jsonb; v_seen boolean; v_items int;
begin
  insert into rafiq.book_imports (title, file_name, file_hash, page_count, status)
  values ('كتاب النشاط العلمي', 'science-1.pdf', 'hash-e2e', 96, 'uploaded')
  returning id into v_import;

  insert into rafiq.import_items (import_id, kind, title, parent_ref, position, page_from, page_to, status)
  values (v_import, 'unit', 'الوحدة الثالثة', null, 0, 40, 60, 'accepted'),
         (v_import, 'lesson', 'درس الأسنان', 'الوحدة الثالثة', 1, 41, 48, 'accepted');

  select count(*) into v_items from rafiq.import_items where import_id = v_import;
  if v_items <> 2 then
    raise exception 'import stored % items', v_items;
  end if;

  -- Materialise the accepted items into the curriculum, the way the import page does.
  insert into rafiq.units (subject_id, title, sort)
  select s.id, 'الوحدة الثالثة', 3
  from rafiq.subjects s
  where s.name = 'النشاط العلمي'
    and s.level_id = (select level_id from rafiq.student_accounts where invite_code = 'p3codeAA')
  returning id into v_unit;

  insert into rafiq.lessons (unit_id, slug, title, status, sort)
  values (v_unit, 'p3-cycle-lesson', 'درس الأسنان', 'draft', 5)
  returning id into v_lesson;

  update rafiq.book_imports set status = 'imported' where id = v_import;

  -- The draft must be refused by the database, not only by the screen.
  begin
    perform rafiq.publish_lesson(v_lesson, 'نشر قبل الاعتماد');
    v_result := 'published';
  exception when others then
    v_result := sqlerrm;
  end;
  if v_result <> 'not_approved' then
    raise exception 'a draft lesson reached publish (%s)', v_result;
  end if;

  if rafiq.submit_lesson_for_review(v_lesson, 'جاهز للمراجعة') <> 'in_review' then
    raise exception 'submit did not move the lesson to in_review';
  end if;

  if rafiq.approve_lesson(v_lesson, 'مقبول للمراجعة') <> 'approved' then
    raise exception 'approve did not move the lesson to approved';
  end if;

  v_version := rafiq.publish_lesson(v_lesson, 'نشر');
  if v_version < 1 then
    raise exception 'publish returned version %', v_version;
  end if;

  -- The learner of the matching level now sees it.
  perform set_config('request.jwt.claims',
    json_build_object('sub', 'b3000000-0000-0000-0000-000000000002', 'role', 'authenticated')::text, false);
  v_catalog := rafiq.student_catalog();
  select exists (
    select 1 from jsonb_array_elements(v_catalog->'subjects') s,
                  jsonb_array_elements(s->'units') u,
                  jsonb_array_elements(u->'lessons') l
    where l->>'slug' = 'p3-cycle-lesson'
  ) into v_seen;
  if not v_seen then
    raise exception 'the published lesson never reached the learner catalog';
  end if;

  -- A learner on another level still does not see it.
  perform set_config('request.jwt.claims',
    json_build_object('sub', 'b3000000-0000-0000-0000-000000000003', 'role', 'authenticated')::text, false);
  v_catalog := rafiq.student_catalog();
  select exists (
    select 1 from jsonb_array_elements(v_catalog->'subjects') s,
                  jsonb_array_elements(s->'units') u,
                  jsonb_array_elements(u->'lessons') l
    where l->>'slug' = 'p3-cycle-lesson'
  ) into v_seen;
  if v_seen then
    raise exception 'the lesson leaked to another level';
  end if;

  raise notice 'ok: import → draft → refused publish → approved → published → learner catalog';
end $$;

select set_config('request.jwt.claims', '', false);

\echo p3_curriculum.sql: passed
