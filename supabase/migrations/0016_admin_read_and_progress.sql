-- Rafiq · 0016: admin read hardening + save_lesson_progress reliability.
--
-- Review-only file. Do NOT apply it to any database (staging or production)
-- without an explicit approval; nothing here is executed by the build.
--
-- Two problems this closes:
--
--   R1  rafiq.lesson_skills was readable by anon and authenticated with
--       `using (true)`, so the skill map of unpublished lessons was public.
--       Editorial tables are super-admin only; lesson links follow their
--       lesson's visibility, exactly like rafiq.lesson_media already does.
--
--   R2  rafiq.save_lesson_progress had four reliability gaps:
--       a) concurrent saves for the same (lesson, key) could collide on the
--          unique index instead of merging (no serialisation, no retry);
--       b) updated_at never moved on update, so parent reports that order by
--          updated_at showed a stale time for every lesson played twice;
--       c) a client could store an arbitrarily large answers payload, or a
--          max_score of a million, and skew every downstream average;
--       d) progress could be written for a lesson that is still a draft, so
--          unpublished content collected student rows.
--
-- Everything the client already calls keeps its signature: the allowlist is
-- stricter, the result shape is identical.

-- ---------------------------------------------------------------------------
-- 1. is_super_admin(): same body, hardened search_path.
--    Without pg_temp last, a temp table could shadow a relation in the body.
-- ---------------------------------------------------------------------------
create or replace function rafiq.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = rafiq, pg_temp
as $$
  select exists (
    select 1 from rafiq.profiles p
    where p.id = auth.uid() and p.is_super_admin and p.active
  );
$$;

revoke all on function rafiq.is_super_admin() from public;
grant execute on function rafiq.is_super_admin() to anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 1b. touch_updated_at(): stamp real time, not transaction start.
--     now() is frozen for the whole transaction, so two writes in one
--     transaction (a save plus its claim, or a batch import) got the same
--     "last touched" time and reports ordered by it looked stale.
-- ---------------------------------------------------------------------------
create or replace function rafiq.touch_updated_at()
returns trigger
language plpgsql
set search_path = rafiq, pg_temp
as $$
begin
  new.updated_at := clock_timestamp();
  return new;
end;
$$;

revoke all on function rafiq.touch_updated_at() from public;

-- ---------------------------------------------------------------------------
-- 2. lesson_skills: a skill link is only as public as its lesson.
-- ---------------------------------------------------------------------------
drop policy if exists lesson_skills_read on rafiq.lesson_skills;
create policy lesson_skills_read on rafiq.lesson_skills
  for select to anon, authenticated
  using (
    rafiq.is_super_admin()
    or exists (
      select 1 from rafiq.lessons l
      where l.id = lesson_id and l.status = 'published'
    )
  );

-- Nothing anonymous needs the link table directly: the student catalogue and
-- the parent reports come from functions that are granted on their own.
revoke select on rafiq.lesson_skills from anon;

-- ---------------------------------------------------------------------------
-- 3. save_lesson_progress: serialise, bound, and keep updated_at honest.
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
declare
  c_max_answers_bytes constant int := 32768;
  c_max_score constant int := 1000;
  v_uid uuid := auth.uid();
  v_student_id uuid;
  v_key text;
  v_requested text := nullif(trim(coalesce(p_student_key, '')), '');
  v_status text;
  v_max int := greatest(coalesce(p_max_score, 0), 0);
  v_score int;
  v_stage text;
  v_name text;
  v_answers jsonb := coalesce(p_answers, '[]'::jsonb);
  v_try int := 0;
begin
  if v_requested is null or not rafiq.progress_key_is_safe(v_requested) then
    raise exception 'invalid_student_key';
  end if;

  select l.status into v_status from rafiq.lessons l where l.id = p_lesson_id;
  if v_status is null then
    raise exception 'lesson_not_found';
  end if;

  -- A learner only writes progress for content that has been published; a
  -- super admin previewing an unpublished lesson is the one exception.
  if v_status <> 'published' and not rafiq.is_super_admin() then
    raise exception 'lesson_not_published';
  end if;

  if v_max > c_max_score then
    raise exception 'invalid_max_score';
  end if;
  if octet_length(v_answers::text) > c_max_answers_bytes then
    raise exception 'answers_too_large';
  end if;

  -- A client cannot report more than a full score.
  v_score := least(greatest(coalesce(p_score, 0), 0), v_max);
  v_stage := left(coalesce(nullif(trim(coalesce(p_stage, '')), ''), 'result'), 40);
  v_name := left(nullif(trim(coalesce(p_student_name, '')), ''), 80);

  if v_uid is not null then
    select s.id into v_student_id
    from rafiq.student_accounts s
    where s.auth_user_id = v_uid
    limit 1;
  end if;

  if v_student_id is not null then
    -- Signed-in learner: the account owns the rows, the client never picks a key.
    v_key := v_student_id::text;
  elsif v_uid is not null then
    v_key := 'user:' || v_uid::text;
  else
    v_key := 'guest:' || v_requested;
  end if;

  -- Serialise every writer of the same row, in a fixed order so a save that
  -- also claims a device key cannot deadlock against a concurrent claim.
  -- Locks release with the transaction; the timeout bounds a stuck caller.
  perform set_config('lock_timeout', '5s', true);
  if v_requested < v_key then
    perform pg_advisory_xact_lock(hashtextextended('rafiq.progress:' || p_lesson_id::text || ':' || v_requested, 0));
    perform pg_advisory_xact_lock(hashtextextended('rafiq.progress:' || p_lesson_id::text || ':' || v_key, 0));
  else
    perform pg_advisory_xact_lock(hashtextextended('rafiq.progress:' || p_lesson_id::text || ':' || v_key, 0));
    perform pg_advisory_xact_lock(hashtextextended('rafiq.progress:' || p_lesson_id::text || ':' || v_requested, 0));
  end if;

  if v_student_id is not null and v_requested <> v_key then
    perform rafiq.claim_progress_rows(v_requested, v_key);
  end if;

  -- Belt and braces: if a writer that does not take this lock (an older
  -- client, a manual fix) inserts the same row between the lock and the
  -- statement, retry the merge instead of failing the save.
  loop
    v_try := v_try + 1;
    begin
      insert into rafiq.lesson_progress(lesson_id, student_key, student_name, stage, score, max_score, passed, attempts, answers)
      values (p_lesson_id, v_key, v_name, v_stage,
              v_score, v_max, coalesce(p_passed, false), 1, v_answers)
      on conflict (lesson_id, student_key) do update
        set score     = case when rafiq.progress_ratio(excluded.score, excluded.max_score)
                                  > rafiq.progress_ratio(rafiq.lesson_progress.score, rafiq.lesson_progress.max_score)
                             then excluded.score     else rafiq.lesson_progress.score     end,
            max_score = case when rafiq.progress_ratio(excluded.score, excluded.max_score)
                                  > rafiq.progress_ratio(rafiq.lesson_progress.score, rafiq.lesson_progress.max_score)
                             then excluded.max_score else rafiq.lesson_progress.max_score end,
            stage     = case when rafiq.progress_ratio(excluded.score, excluded.max_score)
                                  > rafiq.progress_ratio(rafiq.lesson_progress.score, rafiq.lesson_progress.max_score)
                             then excluded.stage     else rafiq.lesson_progress.stage     end,
            answers   = case when rafiq.progress_ratio(excluded.score, excluded.max_score)
                                  > rafiq.progress_ratio(rafiq.lesson_progress.score, rafiq.lesson_progress.max_score)
                             then excluded.answers   else rafiq.lesson_progress.answers   end,
            passed    = rafiq.lesson_progress.passed or excluded.passed,
            attempts  = rafiq.lesson_progress.attempts + 1,
            student_name = coalesce(excluded.student_name, rafiq.lesson_progress.student_name),
            -- clock_timestamp: now() is frozen at transaction start, so a replay
            -- inside one transaction would keep the old timestamp.
            updated_at = clock_timestamp();
      exit;
    exception when unique_violation then
      if v_try >= 3 then
        raise;
      end if;
    end;
  end loop;
end;
$$;

revoke all on function rafiq.save_lesson_progress(uuid, text, int, int, boolean, text, jsonb, text) from public;
grant execute on function rafiq.save_lesson_progress(uuid, text, int, int, boolean, text, jsonb, text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 4. Shape check: the functions above stay as callable as they were.
-- ---------------------------------------------------------------------------
do $$
begin
  if has_function_privilege('anon', 'rafiq.save_lesson_progress(uuid,text,int,int,boolean,text,jsonb,text)', 'EXECUTE') is not true then
    raise exception '0016 would break anonymous saves';
  end if;
  if has_function_privilege('authenticated', 'rafiq.lesson_progress_for(text)', 'EXECUTE') is not true then
    raise exception '0016 would break progress reads';
  end if;
  if has_table_privilege('anon', 'rafiq.lesson_skills', 'SELECT') then
    raise exception '0016 left lesson_skills readable by anon';
  end if;
end $$;
