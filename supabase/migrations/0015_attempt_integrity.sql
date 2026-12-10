-- Rafiq · 0015: attempt integrity.
--
-- 0014 let a signed-in learner write rafiq.student_attempts directly with any
-- `correct` value, and it accepted `p_correct` from the browser as truth. The
-- mastery shown to a parent was therefore only as trustworthy as the client.
--
-- This migration closes that:
--   * the table is read-only for the API roles — attempts are written only by
--     the security-definer path below, whose correctness is computed in the
--     database from the stored answer key;
--   * an attempt is accepted only for a question that belongs to its lesson,
--     that lesson is published, and (for a learner) the lesson's level is the
--     learner's own level;
--   * the browser no longer receives the answer key at all: the learner reads
--     questions through rafiq.student_questions(), which omits `answer`, and the
--     super admin reads the full bank through rafiq.lesson_question_bank();
--   * a super admin reading another learner's mastery leaves an audit row.

-- ---------------------------------------------------------------------------
-- 1. Answer normalisation and grading, in the database
--
-- Text is compared after removing tashkeel, tatweel and punctuation, unifying
-- alef/ya/ta-marbuta and converting Arabic-Indic digits, so "الماءُ" and "الماء"
-- are the same answer. `long` answers (essays) are never auto-marked correct:
-- no honest automatic check exists, so they stay false until a human reviews.
-- ---------------------------------------------------------------------------
create or replace function rafiq.normalize_answer(p_text text)
returns text
language sql
immutable
parallel safe
set search_path = pg_catalog, pg_temp
as $$
  select regexp_replace(
    translate(
      translate(
        translate(
          translate(
            translate(
              translate(
                translate(lower(coalesce(p_text, '')), 'ًٌٍَُِّْـ', ''),
                'أإآٱ', 'اااا'),
              'ى', 'ي'),
            'ة', 'ه'),
          '٠١٢٣٤٥٦٧٨٩', '0123456789'),
        '۰۱۲۳۴۵۶۷۸۹', '0123456789'),
      ' ', ''),
    '[^0-9a-zء-ي]+', '', 'g')
$$;

revoke all on function rafiq.normalize_answer(text) from public, anon, authenticated;

create or replace function rafiq.grade_answer(
  p_type text,
  p_options jsonb,
  p_expected jsonb,
  p_answer jsonb
)
returns boolean
language plpgsql
immutable
set search_path = rafiq, pg_temp
as $$
declare
  v_expected jsonb := p_expected;
  v_answer text;
  v_index int;
begin
  if v_expected is null or v_expected = 'null'::jsonb or p_answer is null then
    return false;
  end if;

  -- The submitted value: a bare scalar, or the {"choice": n} / {"text": "..."}
  -- shapes an older client sends.
  if jsonb_typeof(p_answer) = 'object' then
    v_answer := coalesce(p_answer->>'choice', p_answer->>'text', p_answer->>'value');
  elsif jsonb_typeof(p_answer) = 'array' then
    v_answer := p_answer->>0;
  else
    v_answer := p_answer #>> '{}';
  end if;
  if v_answer is null then
    return false;
  end if;

  if p_type = 'long' then
    return false;
  end if;

  if p_type = 'mcq' then
    if jsonb_typeof(v_expected) = 'number' then
      v_index := (v_expected #>> '{}')::int;
    elsif (v_expected #>> '{}') ~ '^[0-9]+$' then
      v_index := (v_expected #>> '{}')::int;
    end if;
    if v_index is not null then
      if v_answer ~ '^[0-9]+$' then
        return v_answer::int = v_index;
      end if;
      return rafiq.normalize_answer(v_answer) = rafiq.normalize_answer(p_options->>v_index);
    end if;
  end if;

  -- Free-text and short answers: one accepted value, or a list of them.
  if jsonb_typeof(v_expected) = 'array' then
    return exists (
      select 1
      from jsonb_array_elements(v_expected) e
      where rafiq.normalize_answer(e #>> '{}') = rafiq.normalize_answer(v_answer)
    );
  end if;

  return rafiq.normalize_answer(v_expected #>> '{}') = rafiq.normalize_answer(v_answer);
end;
$$;

revoke all on function rafiq.grade_answer(text, jsonb, jsonb, jsonb) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. The only write path for an attempt
--
-- The learner comes from the JWT. Correctness is computed here from the stored
-- key; the caller's opinion of its own answer is never used. The response says
-- whether the answer was right and carries the explanation — never the key.
-- ---------------------------------------------------------------------------
create or replace function rafiq.submit_student_answer(
  p_lesson_id uuid,
  p_question_id uuid,
  p_answer jsonb,
  p_seconds int default null
)
returns table (correct boolean, explanation text)
language plpgsql
security definer
set search_path = rafiq, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_student rafiq.student_accounts;
  v_key text;
  v_question record;
  v_ok boolean;
begin
  if v_uid is null then
    raise exception 'not_authorized';
  end if;

  select * into v_student
  from rafiq.student_accounts s
  where s.auth_user_id = v_uid
  limit 1;

  if v_student.id is not null then
    v_key := v_student.id::text;
  else
    -- A signed-in non-learner keeps a preview namespace of its own.
    v_key := 'user:' || v_uid::text;
  end if;

  select q.skill_id, q.type, q.options, q.answer, q.explanation,
         l.status, sub.level_id
    into v_question
  from rafiq.questions q
  join rafiq.lessons l on l.id = q.lesson_id
  join rafiq.units u on u.id = l.unit_id
  join rafiq.subjects sub on sub.id = u.subject_id
  where q.id = p_question_id
    and q.lesson_id = p_lesson_id
    and q.status <> 'retired';

  if v_question.type is null then
    raise exception 'question_not_in_lesson';
  end if;
  if v_question.status <> 'published' then
    raise exception 'lesson_not_published';
  end if;

  if v_student.id is not null then
    if v_student.level_id is null then
      raise exception 'learner_level_missing';
    end if;
    if v_student.level_id <> v_question.level_id then
      raise exception 'level_mismatch';
    end if;
  end if;

  v_ok := rafiq.grade_answer(v_question.type, v_question.options, v_question.answer, p_answer);

  insert into rafiq.student_attempts(student_key, lesson_id, question_id, skill_id, correct, answer, seconds)
  values (
    v_key,
    p_lesson_id,
    p_question_id,
    v_question.skill_id,
    coalesce(v_ok, false),
    p_answer,
    greatest(0, least(coalesce(p_seconds, 0), 86400))
  );

  return query select coalesce(v_ok, false), v_question.explanation;
end;
$$;

revoke all on function rafiq.submit_student_answer(uuid, uuid, jsonb, int) from public, anon;
grant execute on function rafiq.submit_student_answer(uuid, uuid, jsonb, int) to authenticated;

-- ---------------------------------------------------------------------------
-- 3. The 0014 signature stays callable, but p_correct is ignored
--
-- A client built against 0014 keeps recording its attempts; it just cannot
-- decide any more whether they were right. Every call is graded from the key.
-- ---------------------------------------------------------------------------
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
begin
  -- p_correct is deliberately unused: it came from the browser.
  perform rafiq.submit_student_answer(p_lesson_id, p_question_id, p_answer, p_seconds);
end;
$$;

revoke all on function rafiq.record_student_attempt(uuid, uuid, boolean, jsonb, int) from public, anon;
grant execute on function rafiq.record_student_attempt(uuid, uuid, boolean, jsonb, int) to authenticated;

-- ---------------------------------------------------------------------------
-- 4. What a learner may read
--
-- The question payload without the answer key, and only for a published lesson
-- at the learner's own level. This is what the lesson engine reads now.
-- ---------------------------------------------------------------------------
create or replace function rafiq.student_questions(p_lesson_id uuid)
returns table (
  id uuid,
  lesson_id uuid,
  type text,
  prompt text,
  options jsonb,
  explanation text,
  hint text,
  points int,
  difficulty text,
  sort int
)
language plpgsql
stable
security definer
set search_path = rafiq, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_level uuid;
  v_lesson_level uuid;
  v_status text;
begin
  if v_uid is null then
    raise exception 'not_authorized';
  end if;

  select l.status, sub.level_id
    into v_status, v_lesson_level
  from rafiq.lessons l
  join rafiq.units u on u.id = l.unit_id
  join rafiq.subjects sub on sub.id = u.subject_id
  where l.id = p_lesson_id;

  if v_status is null or v_status <> 'published' then
    raise exception 'lesson_not_published';
  end if;

  select s.level_id into v_level
  from rafiq.student_accounts s
  where s.auth_user_id = v_uid
  limit 1;

  if found and v_level is null then
    raise exception 'learner_level_missing';
  end if;
  if found and v_level <> v_lesson_level then
    raise exception 'level_mismatch';
  end if;

  return query
    select q.id, q.lesson_id, q.type, q.prompt, q.options, q.explanation,
           q.hint, q.points, q.difficulty, q.sort
    from rafiq.questions q
    where q.lesson_id = p_lesson_id
      and q.status <> 'retired'
    order by q.sort;
end;
$$;

revoke all on function rafiq.student_questions(uuid) from public, anon;
grant execute on function rafiq.student_questions(uuid) to authenticated;

-- The super admin keeps the full bank, answer included, through one audited
-- door — the table itself no longer exposes `answer` to the API roles.
create or replace function rafiq.lesson_question_bank(p_lesson_id uuid)
returns setof rafiq.questions
language sql
stable
security definer
set search_path = rafiq, pg_temp
as $$
  select q.*
  from rafiq.questions q
  where q.lesson_id = p_lesson_id
    and rafiq.is_super_admin()
  order by q.sort
$$;

revoke all on function rafiq.lesson_question_bank(uuid) from public, anon;
grant execute on function rafiq.lesson_question_bank(uuid) to authenticated;

-- Column-level SELECT: the answer key is not in the list. The row-level policy
-- (published lessons, or super admin) still decides which rows are visible.
revoke select on rafiq.questions from anon, authenticated;
grant select (
  id, lesson_id, type, prompt, options, explanation, hint, points,
  difficulty, sort, status, skill_id, source, reviewed_by, reviewed_at,
  created_at, updated_at
) on rafiq.questions to authenticated;
grant select (id, lesson_id, type, prompt, options, hint, points, difficulty, sort)
  on rafiq.questions to anon;

-- ---------------------------------------------------------------------------
-- 5. The attempts table is append-only from the database side
--
-- Reads stay open to the API roles because the admin policies scope them and
-- the learner never reads this table directly (mastery comes from
-- student_skill_state). Writes now happen only inside submit_student_answer().
-- ---------------------------------------------------------------------------
revoke insert, update, delete, truncate on rafiq.student_attempts from anon, authenticated;
revoke usage, select on sequence rafiq.student_attempts_id_seq from anon, authenticated;
grant select on rafiq.student_attempts to authenticated;

-- ---------------------------------------------------------------------------
-- 6. Audit: a super admin reading another learner's mastery
--
-- The rule itself is unchanged (a supplied p_learner counts only for the super
-- admin). The wrapper now records who looked at which learner, and what they
-- called, and when — the minimum needed to answer "who saw this child's data?".
-- It is fail-closed: if the audit row cannot be written, the read fails.
-- ---------------------------------------------------------------------------
create or replace function rafiq.skill_state_for(p_learner_key text)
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
  with mine as (
    select a.*
    from rafiq.student_attempts a
    where a.student_key = p_learner_key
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

revoke all on function rafiq.skill_state_for(text) from public, anon, authenticated;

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
language plpgsql
security definer
set search_path = rafiq, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_key text;
begin
  if p_learner is not null and rafiq.is_super_admin() then
    v_key := p_learner;
    insert into rafiq.admin_audit_log(actor, actor_email, action, entity, entity_id, details)
    values (
      v_uid,
      (select p.email from rafiq.profiles p where p.id = v_uid),
      'learner_mastery_read',
      'student_attempts',
      v_key,
      jsonb_build_object('source', 'student_skill_state')
    );
  elsif v_uid is null then
    v_key := null;
  else
    v_key := coalesce(
      (select s.id::text from rafiq.student_accounts s where s.auth_user_id = v_uid limit 1),
      'user:' || v_uid::text
    );
  end if;

  return query select * from rafiq.skill_state_for(v_key);
end;
$$;

revoke all on function rafiq.student_skill_state(text) from public, anon;
grant execute on function rafiq.student_skill_state(text) to authenticated;
