-- Rafiq · P2 seed: the database as it looks BEFORE 0013 is applied.
--
-- run_local.sh applies migrations 0001..0012, runs this file, then applies
-- 0013 and runs p2_lesson_progress_continuity.sql. That order is the only way
-- to test the one-time quarantine step (section 10 of 0013) as it really runs
-- in production, instead of faking its output.

\set ON_ERROR_STOP on

create extension if not exists pgcrypto;

with u as (
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at)
  values
    ('00000000-0000-0000-0000-000000000000', 'c3000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', 'p2-parent@rafiq.test', 'x', now(), now(), now()),
    ('00000000-0000-0000-0000-000000000000', 'c3000000-0000-0000-0000-000000000002', 'authenticated', 'authenticated', 'p2-student-a@rafiq.test', 'x', now(), now(), now()),
    ('00000000-0000-0000-0000-000000000000', 'c3000000-0000-0000-0000-000000000003', 'authenticated', 'authenticated', 'p2-student-b@rafiq.test', 'x', now(), now(), now())
  returning id
)
select from u;

insert into rafiq.parent_accounts (auth_user_id, full_name, email)
values ('c3000000-0000-0000-0000-000000000001', 'ولي أمر P2', 'p2-parent@rafiq.test');

insert into rafiq.student_accounts (auth_user_id, parent_id, full_name, level_id, invite_code)
select 'c3000000-0000-0000-0000-000000000002'::uuid, p.id, 'طالب P2 أ', null::uuid, 'p2codeAA'
from rafiq.parent_accounts p where p.email = 'p2-parent@rafiq.test'
union all
select 'c3000000-0000-0000-0000-000000000003'::uuid, p.id, 'طالب P2 ب', null::uuid, 'p2codeBB'
from rafiq.parent_accounts p where p.email = 'p2-parent@rafiq.test';

with chain as (
  insert into rafiq.academic_years (name) values ('2027') returning id
), lvl as (
  insert into rafiq.levels (year_id, name) select id, 'المستوى P2' from chain returning id
), sub as (
  insert into rafiq.subjects (level_id, name) select id, 'رياضيات P2' from lvl returning id
), unt as (
  insert into rafiq.units (subject_id, title) select id, 'وحدة P2' from sub returning id
)
insert into rafiq.lessons (unit_id, slug, title, status)
select id, 'p2-lesson-' || v.n, 'درس P2 ' || v.n, 'published'
from unt, (values (1), (2), (3), (4)) as v(n);

-- Legacy rows written by the app before this migration existed: raw device
-- keys, one per lesson, as 0004 allowed them to be written.
insert into rafiq.lesson_progress (lesson_id, student_key, score, max_score, passed, attempts, stage, answers)
select l.id, v.key, v.score, v.max_score, v.passed, v.attempts, v.stage, '[]'::jsonb
from (values
  ('p2-lesson-1', 'legacy-dev-0001', 4, 10, false, 2, 'questions'),
  ('p2-lesson-2', 'legacy-dev-0002', 5,  5, true,  1, 'result'),
  ('p2-lesson-3', 'legacy-dev-0003', 9, 10, true,  2, 'result')
) as v(slug, key, score, max_score, passed, attempts, stage)
join rafiq.lessons l on l.slug = v.slug;

-- A row already written under a real student account id: the quarantine must
-- leave it exactly where it is.
insert into rafiq.lesson_progress (lesson_id, student_key, score, max_score, passed, attempts, stage, answers)
select l.id,
       (select s.id::text from rafiq.student_accounts s where s.invite_code = 'p2codeAA'),
       2, 10, false, 1, 'result', '[]'::jsonb
from rafiq.lessons l where l.slug = 'p2-lesson-4';
