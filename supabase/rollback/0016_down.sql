-- Rafiq · rollback for 0016 (admin read hardening + progress reliability).
--
-- Restores the exact 0013 + 0014 shape. 0015 is not touched: its attempt
-- integrity rules stay in force after this rollback, on purpose.

-- ---------------------------------------------------------------------------
-- 1. is_super_admin: back to the 0001 search_path.
-- ---------------------------------------------------------------------------
create or replace function rafiq.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = rafiq, public
as $$
  select exists (
    select 1 from rafiq.profiles p
    where p.id = auth.uid() and p.is_super_admin and p.active
  );
$$;

revoke all on function rafiq.is_super_admin() from public;
grant execute on function rafiq.is_super_admin() to anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 1b. touch_updated_at: back to now().
-- ---------------------------------------------------------------------------
create or replace function rafiq.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- 2. lesson_skills: back to the 0014 policy and grant.
-- ---------------------------------------------------------------------------
drop policy if exists lesson_skills_read on rafiq.lesson_skills;
create policy lesson_skills_read on rafiq.lesson_skills for select to anon, authenticated using (true);
grant select on rafiq.lesson_skills to anon;

-- ---------------------------------------------------------------------------
-- 3. save_lesson_progress: back to the 0013 body.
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
  v_uid uuid := auth.uid();
  v_student_id uuid;
  v_key text;
  v_requested text := nullif(trim(coalesce(p_student_key, '')), '');
  v_max int := greatest(coalesce(p_max_score, 0), 0);
  v_score int;
begin
  if v_requested is null or not rafiq.progress_key_is_safe(v_requested) then
    raise exception 'invalid_student_key';
  end if;
  if not exists (select 1 from rafiq.lessons where id = p_lesson_id) then
    raise exception 'lesson_not_found';
  end if;

  v_score := least(greatest(coalesce(p_score, 0), 0), v_max);

  if v_uid is not null then
    select s.id into v_student_id
    from rafiq.student_accounts s
    where s.auth_user_id = v_uid
    limit 1;
  end if;

  if v_student_id is not null then
    if v_requested <> v_student_id::text then
      perform rafiq.claim_progress_rows(v_requested, v_student_id::text);
    end if;
    v_key := v_student_id::text;
  elsif v_uid is not null then
    v_key := 'user:' || v_uid::text;
  else
    v_key := 'guest:' || v_requested;
  end if;

  insert into rafiq.lesson_progress(lesson_id, student_key, student_name, stage, score, max_score, passed, attempts, answers)
  values (p_lesson_id, v_key, p_student_name, coalesce(p_stage, 'result'),
          v_score, v_max, coalesce(p_passed, false), 1, coalesce(p_answers, '[]'::jsonb))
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
        student_name = coalesce(excluded.student_name, rafiq.lesson_progress.student_name);
end;
$$;

revoke all on function rafiq.save_lesson_progress(uuid, text, int, int, boolean, text, jsonb, text) from public;
grant execute on function rafiq.save_lesson_progress(uuid, text, int, int, boolean, text, jsonb, text) to anon, authenticated;

-- 0015 hardening is not reverted here: no grant is widened back to public.
