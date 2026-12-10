-- Rafiq · rollback for 0015_attempt_integrity.sql (local use only).
--
-- Puts the 0014 shape back: direct write grants on student_attempts, the
-- client-supplied p_correct, the full question row (answer included) for the
-- API roles, and the un-audited student_skill_state.
--
-- This is a deliberate return to the 0014 behaviour, not a safe state: after it
-- runs, a browser can again decide whether its own answer was right. Only use it
-- to go back to a build that expects 0014, and re-apply 0015 as soon as that
-- build is gone.

begin;

-- 1. Mastery back to the 0014 function ---------------------------------------
drop function if exists rafiq.student_skill_state(text);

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

drop function if exists rafiq.skill_state_for(text);

-- 2. Attempts back to the 0014 writer ----------------------------------------
drop function if exists rafiq.record_student_attempt(uuid, uuid, boolean, jsonb, int);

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

-- 3. The 0015 read paths go away ---------------------------------------------
drop function if exists rafiq.submit_student_answer(uuid, uuid, jsonb, int);
drop function if exists rafiq.student_questions(uuid);
drop function if exists rafiq.lesson_question_bank(uuid);
drop function if exists rafiq.grade_answer(text, jsonb, jsonb, jsonb);
drop function if exists rafiq.normalize_answer(text);

-- 4. Grants back to the 0001/0014 shape --------------------------------------
grant select on rafiq.questions to anon, authenticated;
grant select, insert, update, delete on rafiq.student_attempts to authenticated;
grant usage, select on sequence rafiq.student_attempts_id_seq to authenticated;

commit;
