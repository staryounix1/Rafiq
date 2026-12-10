-- Rafiq · P4 regression: attempt integrity (0015).
--
-- Reproduces the attacks 0015 closes, then proves they fail:
--   * a learner writes its own attempts with correct = true;
--   * a learner sends p_correct = true for a wrong answer;
--   * a learner records an attempt for a draft lesson, another level, or a
--     question that belongs to a different lesson;
--   * a learner reads another learner's mastery by supplying p_learner;
--   * a learner (or anon) reads the answer key from rafiq.questions;
--   * a super admin reads a learner's mastery without a trace.
--
-- Runs after p3_curriculum.sql, whose fixtures it reuses. Every block raises on
-- failure. Roles: anon = no claims, authenticated = signed-in JWT claims.

\set ON_ERROR_STOP on

-- ---------------------------------------------------------------------------
-- 0. Helpers
-- ---------------------------------------------------------------------------
create or replace function p4_assert(p_ok boolean, p_msg text)
returns void
language plpgsql
as $$
begin
  if p_ok is not true then
    raise exception 'FAILED: %', p_msg;
  end if;
  raise notice 'ok: %', p_msg;
end $$;

-- Runs a statement and returns its error as "SQLSTATE:message", or 'none'.
create or replace function p4_error(p_sql text)
returns text
language plpgsql
as $$
begin
  execute p_sql;
  return 'none';
exception when others then
  return sqlstate || ':' || sqlerrm;
end $$;

create or replace function p4_as(p_uid uuid)
returns void
language sql
as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, false);
$$;

create or replace function p4_as_anon()
returns void
language sql
as $$
  select set_config('request.jwt.claims', '{"role":"anon"}', false);
$$;

-- 0013 revoked the default EXECUTE grant, so the test helpers are granted
-- explicitly. They exist only in the throwaway test database.
grant execute on function p4_assert(boolean, text) to authenticated, anon;
grant execute on function p4_error(text) to authenticated, anon;
grant execute on function p4_as(uuid) to authenticated, anon;
grant execute on function p4_as_anon() to authenticated, anon;

-- ---------------------------------------------------------------------------
-- 1. Fixtures: a question on the level-2 lesson, one on the draft lesson, and
--    free-text questions on the level-1 lesson.
-- ---------------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from rafiq.lessons where slug = 'p3-lesson-a') then
    raise exception 'p4 needs the p3 fixtures (run p3_curriculum.sql first)';
  end if;
end $$;

insert into rafiq.questions (lesson_id, type, prompt, options, answer, points, difficulty, status)
select l.id, 'mcq', 'سؤال مستوى ثان', '["أ","ب"]'::jsonb, '1'::jsonb, 1, 'easy', 'approved'
from rafiq.lessons l where l.slug = 'p3-lesson-b';

insert into rafiq.questions (lesson_id, type, prompt, options, answer, points, difficulty, status)
select l.id, 'mcq', 'سؤال درس مسودة', '["أ","ب"]'::jsonb, '0'::jsonb, 1, 'easy', 'approved'
from rafiq.lessons l where l.slug = 'p3-lesson-a-draft';

insert into rafiq.questions (lesson_id, type, prompt, options, answer, points, difficulty, status)
select l.id, 'short', 'اكتب كلمة الماء', '[]'::jsonb, '"الماء"'::jsonb, 1, 'easy', 'approved'
from rafiq.lessons l where l.slug = 'p3-lesson-a';

insert into rafiq.questions (lesson_id, type, prompt, options, answer, points, difficulty, status)
select l.id, 'mcq', 'سؤال مسحوب', '["أ","ب"]'::jsonb, '0'::jsonb, 1, 'easy', 'retired'
from rafiq.lessons l where l.slug = 'p3-lesson-a';

insert into rafiq.questions (lesson_id, type, prompt, options, answer, points, difficulty, status)
select l.id, 'long', 'اشرح دورة الماء', '[]'::jsonb, '"دورة الماء تبدأ بالتبخر"'::jsonb, 2, 'medium', 'approved'
from rafiq.lessons l where l.slug = 'p3-lesson-a';

select l.id as lesson_a from rafiq.lessons l where l.slug = 'p3-lesson-a' \gset
select l.id as lesson_a_draft from rafiq.lessons l where l.slug = 'p3-lesson-a-draft' \gset
select l.id as lesson_b from rafiq.lessons l where l.slug = 'p3-lesson-b' \gset
select q.id as q_a from rafiq.questions q join rafiq.lessons l on l.id = q.lesson_id
  where l.slug = 'p3-lesson-a' and q.type = 'mcq' limit 1 \gset
select q.id as q_short from rafiq.questions q join rafiq.lessons l on l.id = q.lesson_id
  where l.slug = 'p3-lesson-a' and q.type = 'short' limit 1 \gset
select q.id as q_retired from rafiq.questions q join rafiq.lessons l on l.id = q.lesson_id
  where l.slug = 'p3-lesson-a' and q.status = 'retired' limit 1 \gset
select q.id as q_long from rafiq.questions q join rafiq.lessons l on l.id = q.lesson_id
  where l.slug = 'p3-lesson-a' and q.type = 'long' limit 1 \gset
select q.id as q_draft from rafiq.questions q join rafiq.lessons l on l.id = q.lesson_id
  where l.slug = 'p3-lesson-a-draft' limit 1 \gset
select q.id as q_b from rafiq.questions q join rafiq.lessons l on l.id = q.lesson_id
  where l.slug = 'p3-lesson-b' limit 1 \gset
select s.id::text as learner_a from rafiq.student_accounts s where s.invite_code = 'p3codeAA' \gset
select s.id::text as learner_b from rafiq.student_accounts s where s.invite_code = 'p3codeBB' \gset

-- A learner whose account has no level yet.
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at)
values ('00000000-0000-0000-0000-000000000000', 'b3000000-0000-0000-0000-000000000004',
        'authenticated', 'authenticated', 'p4-no-level@rafiq.test', 'x', now(), now(), now())
on conflict (id) do nothing;

insert into rafiq.student_accounts (auth_user_id, full_name, invite_code)
values ('b3000000-0000-0000-0000-000000000004', 'تلميذ بلا مستوى', 'p4codeNL')
on conflict (invite_code) do nothing;

-- ---------------------------------------------------------------------------
-- 2. Grants: the table is read-only for the API roles, and the new functions
--    are not open to PUBLIC or anon.
-- ---------------------------------------------------------------------------
select p4_assert(
  not has_table_privilege('authenticated', 'rafiq.student_attempts', 'INSERT')
  and not has_table_privilege('authenticated', 'rafiq.student_attempts', 'UPDATE')
  and not has_table_privilege('authenticated', 'rafiq.student_attempts', 'DELETE')
  and not has_table_privilege('authenticated', 'rafiq.student_attempts', 'TRUNCATE'),
  'authenticated has no write privilege on student_attempts');

select p4_assert(
  has_table_privilege('authenticated', 'rafiq.student_attempts', 'SELECT'),
  'authenticated keeps read access, scoped by the admin policy');

select p4_assert(
  not has_table_privilege('anon', 'rafiq.student_attempts', 'SELECT'),
  'anon cannot read attempts');

select p4_assert(
  not has_sequence_privilege('authenticated', 'rafiq.student_attempts_id_seq', 'USAGE')
  and not has_sequence_privilege('authenticated', 'rafiq.student_attempts_id_seq', 'SELECT'),
  'authenticated has no sequence privilege');

select p4_assert(
  not has_column_privilege('authenticated', 'rafiq.questions', 'answer', 'SELECT'),
  'authenticated cannot select the answer key column');

select p4_assert(
  not has_column_privilege('anon', 'rafiq.questions', 'answer', 'SELECT'),
  'anon cannot select the answer key column');

select p4_assert(
  has_column_privilege('authenticated', 'rafiq.questions', 'prompt', 'SELECT'),
  'authenticated can still read the question text');

select p4_assert(
  has_function_privilege('authenticated', 'rafiq.submit_student_answer(uuid,uuid,jsonb,int)', 'EXECUTE')
  and not has_function_privilege('anon', 'rafiq.submit_student_answer(uuid,uuid,jsonb,int)', 'EXECUTE'),
  'submit_student_answer: authenticated yes, anon no');

select p4_assert(
  has_function_privilege('authenticated', 'rafiq.student_questions(uuid)', 'EXECUTE')
  and not has_function_privilege('anon', 'rafiq.student_questions(uuid)', 'EXECUTE'),
  'student_questions: authenticated yes, anon no');

select p4_assert(
  has_function_privilege('authenticated', 'rafiq.lesson_question_bank(uuid)', 'EXECUTE')
  and not has_function_privilege('anon', 'rafiq.lesson_question_bank(uuid)', 'EXECUTE'),
  'lesson_question_bank: authenticated yes, anon no');

select p4_assert(
  not has_function_privilege('anon', 'rafiq.record_student_attempt(uuid,uuid,boolean,jsonb,int)', 'EXECUTE'),
  'anon cannot call the legacy attempt writer');

select p4_assert(
  not exists (
    select 1
    from pg_proc p
    cross join lateral aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
    where p.oid in (
      'rafiq.submit_student_answer(uuid,uuid,jsonb,int)'::regprocedure,
      'rafiq.student_questions(uuid)'::regprocedure,
      'rafiq.lesson_question_bank(uuid)'::regprocedure,
      'rafiq.grade_answer(text,jsonb,jsonb,jsonb)'::regprocedure,
      'rafiq.normalize_answer(text)'::regprocedure,
      'rafiq.skill_state_for(text)'::regprocedure
    )
    and a.grantee = 0
  ),
  'no new function is executable by PUBLIC');

-- ---------------------------------------------------------------------------
-- 3. A learner cannot write the table or the sequence directly
-- ---------------------------------------------------------------------------
select p4_as('b3000000-0000-0000-0000-000000000002');
set role authenticated;

select p4_assert(
  p4_error(format(
    'insert into rafiq.student_attempts(student_key, lesson_id, correct) values (%L, %L, true)',
    :'learner_a', :'lesson_a')) like '%permission denied%',
  'a direct INSERT as authenticated is refused');

select p4_assert(
  p4_error(format(
    'update rafiq.student_attempts set correct = true where student_key = %L', :'learner_a')) like '%permission denied%',
  'a direct UPDATE as authenticated is refused');

select p4_assert(
  p4_error('delete from rafiq.student_attempts') like '%permission denied%',
  'a direct DELETE as authenticated is refused');

select p4_assert(
  (select count(*) from rafiq.student_attempts) = 0,
  'a learner sees no attempt rows through RLS');

-- The answer key is not readable by the signed-in learner either.
select p4_assert(
  p4_error('select answer from rafiq.questions limit 1') like '%permission denied%',
  'a signed-in learner cannot select the answer key');

-- ---------------------------------------------------------------------------
-- 4. Grading happens in the database
-- ---------------------------------------------------------------------------
-- p3 already wrote two attempts for learner A; measure from here on.
reset role;
select coalesce(max(id), 0) as mark from rafiq.student_attempts \gset
select coalesce(sum(attempts), 0) as m_att, coalesce(sum(correct), 0) as m_cor
  from rafiq.student_skill_state() \gset

set role authenticated;

-- The wrong answer with p_correct = true (the 0014 attack) is stored as false.
select * from rafiq.record_student_attempt(:'lesson_a', :'q_a', true, '"1"'::jsonb, 5);

select correct as c_right from rafiq.submit_student_answer(:'lesson_a', :'q_a', '"0"'::jsonb, 4) \gset
select correct as c_wrong from rafiq.submit_student_answer(:'lesson_a', :'q_a', '"1"'::jsonb, 3) \gset
select correct as c_text from rafiq.submit_student_answer(:'lesson_a', :'q_short', '"الماءُ"'::jsonb, 2) \gset
select correct as c_long from rafiq.submit_student_answer(:'lesson_a', :'q_long', '"دورة الماء تبدأ بالتبخر"'::jsonb, 1) \gset

reset role;

select p4_assert(:'c_right' = 't', 'the stored key marks the right option correct');
select p4_assert(:'c_wrong' = 'f', 'a wrong option is returned as incorrect');
select p4_assert(:'c_text' = 't', 'free text is graded after Arabic normalisation');
select p4_assert(:'c_long' = 'f', 'an essay is never auto-marked correct');

select p4_assert(
  (select array_agg(correct order by id) from rafiq.student_attempts
    where student_key = :'learner_a' and id > :mark)
    = array[false, true, false, true, false],
  'the forged p_correct=true is stored as false; only the key decides');

select p4_assert(
  (select correct from rafiq.student_attempts
    where student_key = :'learner_a' and id > :mark order by id limit 1) = false,
  'the forged attempt is the first row and it is false');

select p4_assert(
  (select seconds from rafiq.student_attempts
    where student_key = :'learner_a' and id > :mark order by id limit 1) = 5,
  'seconds are stored as sent');

select p4_assert(
  (select coalesce(sum(attempts), 0) from rafiq.student_skill_state()) = :m_att + 3
  and (select coalesce(sum(correct), 0) from rafiq.student_skill_state()) = :m_cor + 1,
  'mastery counts only the answers the database graded correct');

-- ---------------------------------------------------------------------------
-- 5. Published lesson, lesson/question pairing, and the learner's level
-- ---------------------------------------------------------------------------
select p4_as('b3000000-0000-0000-0000-000000000002');

select p4_assert(
  p4_error(format('select * from rafiq.submit_student_answer(%L, %L, %L::jsonb)',
    :'lesson_a_draft', :'q_draft', '"0"')) like '%lesson_not_published%',
  'an attempt on a draft lesson is refused');

select p4_assert(
  p4_error(format('select * from rafiq.submit_student_answer(%L, %L, %L::jsonb)',
    :'lesson_a', :'q_b', '"1"')) like '%question_not_in_lesson%',
  'a question from another lesson is refused');

select p4_assert(
  p4_error(format('select * from rafiq.submit_student_answer(%L, %L, %L::jsonb)',
    :'lesson_a', :'q_retired', '"0"')) like '%question_not_in_lesson%',
  'a retired question accepts no attempt');

select p4_assert(
  not exists (select 1 from rafiq.student_questions(:'lesson_a') q where q.id = :'q_retired'),
  'a retired question is not served to the learner');

select p4_assert(
  p4_error(format('select * from rafiq.student_questions(%L)', :'lesson_a_draft')) like '%lesson_not_published%',
  'the learner payload refuses a draft lesson');

select p4_assert(
  (select count(*) from rafiq.student_questions(:'lesson_a')) >= 3,
  'the learner payload serves the published lesson');

select p4_assert(
  not exists (
    select 1 from pg_proc p, unnest(p.proargnames) n
    where p.oid = 'rafiq.student_questions(uuid)'::regprocedure and n = 'answer'),
  'the learner payload has no answer column');

-- Learner B is on level 2; lesson A is level 1.
select p4_as('b3000000-0000-0000-0000-000000000003');

select p4_assert(
  p4_error(format('select * from rafiq.submit_student_answer(%L, %L, %L::jsonb)',
    :'lesson_a', :'q_a', '"0"')) like '%level_mismatch%',
  'a level-2 learner cannot record an attempt on a level-1 lesson');

select p4_assert(
  p4_error(format('select * from rafiq.student_questions(%L)', :'lesson_a')) like '%level_mismatch%',
  'a level-2 learner cannot read a level-1 lesson payload');

-- A learner whose account has no level is refused on both doors.
select p4_as('b3000000-0000-0000-0000-000000000004');

select p4_assert(
  p4_error(format('select * from rafiq.student_questions(%L)', :'lesson_a')) like '%learner_level_missing%',
  'a learner without a level gets no question payload');

select p4_assert(
  p4_error(format('select * from rafiq.submit_student_answer(%L, %L, %L::jsonb)',
    :'lesson_a', :'q_a', '"0"')) like '%learner_level_missing%',
  'a learner without a level records no attempt');

select p4_assert(
  (select count(*) from rafiq.student_attempts where student_key = :'learner_b') = 0,
  'the refused attempts left no row for learner B');

-- ---------------------------------------------------------------------------
-- 6. p_learner does not reach another learner, and an admin read is audited
-- ---------------------------------------------------------------------------
select count(*) as audit_before from rafiq.admin_audit_log \gset

-- A learner naming another learner's key gets nothing and leaves no trace.
select p4_as('b3000000-0000-0000-0000-000000000003');
set role authenticated;
select p4_assert(
  (select count(*) from rafiq.student_skill_state(:'learner_a')) = 0,
  'p_learner is ignored for a learner');
select p4_assert(
  (select count(*) from rafiq.lesson_question_bank(:'lesson_a')) = 0,
  'a learner gets no answer bank');
reset role;

select p4_assert(
  (select count(*) from rafiq.admin_audit_log) = :audit_before,
  'a learner read wrote no audit row');

-- The super admin reads learner B's mastery: rows plus one audit row.
select p4_as('b3000000-0000-0000-0000-000000000001');
set role authenticated;
select count(*) as admin_rows from rafiq.student_skill_state(:'learner_b') \gset
select count(*) as bank_rows from rafiq.lesson_question_bank(:'lesson_a') \gset
select p4_assert(
  (select to_jsonb(q) ? 'answer' from rafiq.lesson_question_bank(:'lesson_a') q limit 1),
  'the super admin bank carries the answer key');
reset role;

select p4_assert(
  (select count(*) from rafiq.admin_audit_log) = :audit_before + 1,
  'the admin mastery read wrote exactly one audit row');

select p4_assert(
  (select action from rafiq.admin_audit_log order by id desc limit 1) = 'learner_mastery_read'
  and (select entity from rafiq.admin_audit_log order by id desc limit 1) = 'student_attempts'
  and (select entity_id from rafiq.admin_audit_log order by id desc limit 1) = :'learner_b'
  and (select actor from rafiq.admin_audit_log order by id desc limit 1) = 'b3000000-0000-0000-0000-000000000001'::uuid,
  'the audit row names actor, action and learner');

-- The admin's own read (no p_learner) is not an audited access to a child.
select p4_as('b3000000-0000-0000-0000-000000000001');
set role authenticated;
select count(*) as own_rows from rafiq.student_skill_state() \gset
reset role;
select p4_assert(
  (select count(*) from rafiq.admin_audit_log) = :audit_before + 1,
  'reading without p_learner adds no audit row');

-- ---------------------------------------------------------------------------
-- 7. anon cannot use any of the new doors
-- ---------------------------------------------------------------------------
select p4_as_anon();
set role anon;

select p4_assert(
  p4_error(format('select * from rafiq.submit_student_answer(%L, %L, %L::jsonb)',
    :'lesson_a', :'q_a', '"0"')) like '%permission denied%',
  'anon cannot submit an answer');

select p4_assert(
  p4_error(format('select * from rafiq.student_questions(%L)', :'lesson_a')) like '%permission denied%',
  'anon cannot read the learner payload');

select p4_assert(
  p4_error('select answer from rafiq.questions limit 1') like '%permission denied%',
  'anon cannot read the answer key');

select p4_assert(
  p4_error(format('select * from rafiq.lesson_question_bank(%L)', :'lesson_a')) like '%permission denied%',
  'anon cannot read the admin bank');

reset role;
select p4_as_anon();

select p4_assert(
  p4_error(format('select * from rafiq.submit_student_answer(%L, %L, %L::jsonb)',
    :'lesson_a', :'q_a', '"0"')) like '%not_authorized%',
  'a call without a session is refused');

-- ---------------------------------------------------------------------------
-- 8. Rollback is not silently loaded, and the migration is idempotent enough
--    to be re-run on a fresh database only (documented, not executed here).
-- ---------------------------------------------------------------------------
select p4_assert(
  to_regprocedure('rafiq.submit_student_answer(uuid,uuid,jsonb,int)') is not null
  and to_regprocedure('rafiq.student_questions(uuid)') is not null
  and to_regprocedure('rafiq.lesson_question_bank(uuid)') is not null,
  '0015 objects exist');

select 'p4_attempt_integrity.sql: passed' as result;
