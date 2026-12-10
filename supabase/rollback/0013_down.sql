-- Rafiq · rollback for 0013_lesson_progress_identity.sql (local use only).
--
-- Restores the pre-0013 client-key behaviour and drops everything 0013 added.
-- No row is deleted: rows already claimed into a learner's account keep the
-- account key, and rows still under 'guest:' keep their prefix, so a device
-- that read them before still reads them after.
--
-- What this does NOT undo, by design:
--   * the one-time quarantine of legacy raw keys (section 10 of 0013) - the
--     original raw value is not recoverable, and 'guest:<key>' keeps the data
--     reachable for the device that wrote it;
--   * rafiq.progress_claims is dropped, so a later re-apply of 0013 would let a
--     device key be claimed again. Run this only as a real rollback, not as a
--     way to retry a failed apply.

-- ---------------------------------------------------------------------------
-- 1. Restore the pre-0013 writer: it trusts the caller-supplied key again.
-- ---------------------------------------------------------------------------
create or replace function rafiq.save_lesson_progress(
  p_lesson_id uuid,
  p_student_key text,
  p_score int default 0,
  p_max_score int default 0,
  p_passed boolean default false,
  p_stage text default 'result',
  p_answers jsonb default '[]'::jsonb,
  p_student_name text default null
)
returns void
language plpgsql
security definer
set search_path = rafiq, pg_temp
as $$
begin
  if p_student_key is null or length(p_student_key) < 8 then
    raise exception 'invalid_student_key';
  end if;
  if not exists (select 1 from rafiq.lessons where id = p_lesson_id) then
    raise exception 'lesson_not_found';
  end if;

  insert into rafiq.lesson_progress(lesson_id, student_key, student_name, stage, score, max_score, passed, attempts, answers)
  values (p_lesson_id, p_student_key, p_student_name, coalesce(p_stage, 'result'),
          coalesce(p_score, 0), coalesce(p_max_score, 0), coalesce(p_passed, false), 1, coalesce(p_answers, '[]'::jsonb))
  on conflict (lesson_id, student_key) do update
    set score = greatest(rafiq.lesson_progress.score, excluded.score),
        max_score = excluded.max_score,
        passed = rafiq.lesson_progress.passed or excluded.passed,
        attempts = rafiq.lesson_progress.attempts + 1,
        stage = excluded.stage,
        answers = excluded.answers,
        student_name = coalesce(excluded.student_name, rafiq.lesson_progress.student_name);
end;
$$;

revoke all on function rafiq.save_lesson_progress(uuid, text, int, int, boolean, text, jsonb, text) from public;
grant execute on function rafiq.save_lesson_progress(uuid, text, int, int, boolean, text, jsonb, text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. Restore the pre-0013 reader: it returns every row whose student_key
--    matches the supplied text.
-- ---------------------------------------------------------------------------
create or replace function rafiq.lesson_progress_for(p_student_key text)
returns table (lesson_id uuid, score int, max_score int, passed boolean, attempts int, stage text, updated_at timestamptz)
language sql
stable
security definer
set search_path = rafiq, pg_temp
as $$
  select p.lesson_id, p.score, p.max_score, p.passed, p.attempts, p.stage, p.updated_at
  from rafiq.lesson_progress p
  where p.student_key = p_student_key
  order by p.updated_at desc;
$$;

revoke all on function rafiq.lesson_progress_for(text) from public;
grant execute on function rafiq.lesson_progress_for(text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. Drop what 0013 introduced, dependents first.
-- ---------------------------------------------------------------------------
drop function if exists rafiq.claim_progress(text);
drop function if exists rafiq.claim_progress_rows(text, text);
drop function if exists rafiq.progress_key_for(text);
drop function if exists rafiq.progress_source_key(text);
drop function if exists rafiq.progress_ratio(int, int);
drop function if exists rafiq.progress_key_is_safe(text);

drop table if exists rafiq.progress_claims;
drop index if exists rafiq.lesson_progress_student_key_idx;

-- ---------------------------------------------------------------------------
-- 4. Default privileges are deliberately left untouched.
--    0013 hardened them (no PUBLIC EXECUTE on newly created functions) and that
--    hardening must survive a rollback: re-granting PUBLIC EXECUTE here would
--    re-open F5 for every future function in every schema, which is the hole
--    0013 closed. A function that must be callable by anon/authenticated gets
--    an explicit GRANT in the migration that creates it.
-- ---------------------------------------------------------------------------
