-- Dashboard filter fix: the level lives on rafiq.subjects, not on units.
create or replace function rafiq.admin_dashboard(
  p_from date default (current_date - 30),
  p_to date default current_date,
  p_level uuid default null,
  p_subject uuid default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = rafiq, public
as $$
declare
  result jsonb;
  lessons_filter uuid[];
begin
  if not rafiq.is_super_admin() then
    raise exception 'not_authorized';
  end if;

  select array_agg(l.id) into lessons_filter
  from rafiq.lessons l
  join rafiq.units u on u.id = l.unit_id
  join rafiq.subjects s on s.id = u.subject_id
  where (p_level is null or s.level_id = p_level)
    and (p_subject is null or s.id = p_subject);

  select jsonb_build_object(
    'users', jsonb_build_object(
      'parents', (select count(*) from rafiq.parent_accounts),
      'students', (select count(*) from rafiq.student_accounts),
      'teachers', (select count(*) from rafiq.teacher_accounts),
      'suspended', (select count(*) from rafiq.parent_accounts where status = 'suspended')
        + (select count(*) from rafiq.student_accounts where status = 'suspended')
        + (select count(*) from rafiq.teacher_accounts where status = 'suspended')
    ),
    'content', jsonb_build_object(
      'years', (select count(*) from rafiq.academic_years),
      'levels', (select count(*) from rafiq.levels),
      'subjects', (select count(*) from rafiq.subjects),
      'lessons', (select count(*) from rafiq.lessons),
      'published', (select count(*) from rafiq.lessons where status = 'published'),
      'drafts', (select count(*) from rafiq.lessons where status <> 'published')
    ),
    'learning', jsonb_build_object(
      'attempts', (select count(*) from rafiq.lesson_progress p
        where p.updated_at::date between p_from and p_to),
      'passed', (select count(*) from rafiq.lesson_progress p
        where p.passed and p.updated_at::date between p_from and p_to),
      'avg_score', (select coalesce(round(avg(case when p.max_score > 0 then p.score::numeric * 100 / p.max_score else 0 end), 1), 0)
        from rafiq.lesson_progress p where p.updated_at::date between p_from and p_to),
      'active_students', (select count(distinct p.student_key) from rafiq.lesson_progress p
        where p.updated_at::date between p_from and p_to)
    ),
    'top_lessons', (
      select coalesce(jsonb_agg(t), '[]'::jsonb) from (
        select l.title, count(*) as attempts,
          round(100.0 * count(*) filter (where p.passed) / greatest(count(*), 1)) as pass_rate
        from rafiq.lesson_progress p join rafiq.lessons l on l.id = p.lesson_id
        where p.updated_at::date between p_from and p_to
          and (lessons_filter is null or l.id = any(lessons_filter))
        group by l.title order by attempts desc limit 6
      ) t
    ),
    'top_subjects', (
      select coalesce(jsonb_agg(t), '[]'::jsonb) from (
        select s.name, count(p.id) as attempts
        from rafiq.lessons l
        join rafiq.units u on u.id = l.unit_id
        join rafiq.subjects s on s.id = u.subject_id
        left join rafiq.lesson_progress p on p.lesson_id = l.id
          and p.updated_at::date between p_from and p_to
        where (p_level is null or s.level_id = p_level)
          and (p_subject is null or s.id = p_subject)
        group by s.name order by attempts desc limit 6
      ) t
    ),
    'daily', (
      select coalesce(jsonb_agg(t), '[]'::jsonb) from (
        select d::date as day,
          (select count(*) from rafiq.lesson_progress p where p.updated_at::date = d::date) as lessons,
          (select count(*) from rafiq.usage_events e where e.created_at::date = d::date) as events
        from generate_series(p_from, p_to, interval '1 day') d
      ) t
    ),
    'usage', jsonb_build_object(
      'events', (select count(*) from rafiq.usage_events where created_at::date between p_from and p_to),
      'lesson_starts', (select count(*) from rafiq.usage_events where event = 'lesson_start' and created_at::date between p_from and p_to),
      'lesson_completes', (select count(*) from rafiq.usage_events where event = 'lesson_complete' and created_at::date between p_from and p_to)
    ),
    'errors', jsonb_build_object(
      'open', (select count(*) from rafiq.app_errors where not resolved),
      'since', (select count(*) from rafiq.app_errors where created_at::date between p_from and p_to)
    ),
    'notifications', jsonb_build_object(
      'sent', (select count(*) from rafiq.notifications where status = 'sent'),
      'delivered', (select coalesce(sum(delivered), 0) from rafiq.notifications)
    )
  ) into result;

  return result;
end;
$$;

revoke all on function rafiq.admin_dashboard(date, date, uuid, uuid) from public;
grant execute on function rafiq.admin_dashboard(date, date, uuid, uuid) to authenticated;

-- Cover the filtered queries used by the dashboard listing pages.
create index if not exists subjects_level_idx on rafiq.subjects(level_id);
create index if not exists units_subject_idx on rafiq.units(subject_id);
