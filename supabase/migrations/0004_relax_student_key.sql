-- Student keys can be a 6-digit invite code, so relax the minimum length.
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
set search_path = rafiq, public
as $$
begin
  if p_student_key is null or length(trim(p_student_key)) < 4 then
    raise exception 'invalid_student_key';
  end if;
  if not exists (select 1 from rafiq.lessons where id = p_lesson_id) then
    raise exception 'lesson_not_found';
  end if;

  insert into rafiq.lesson_progress(lesson_id, student_key, student_name, stage, score, max_score, passed, attempts, answers)
  values (p_lesson_id, trim(p_student_key), p_student_name, coalesce(p_stage, 'result'),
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

grant execute on function rafiq.save_lesson_progress(uuid, text, int, int, boolean, text, jsonb, text) to anon, authenticated;
