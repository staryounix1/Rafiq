-- Rafiq · Parent platform: real insights for the parent's own children.
--
-- Review-only file. Do NOT apply it to any database (staging or production)
-- without an explicit approval; nothing here is executed by the build.
--
-- Every function resolves the caller through auth.uid() → parent_accounts, and
-- every child-scoped function re-checks that the requested child is inside the
-- caller's own student_accounts rows before reading a single progress row.
-- lesson_progress rows count as the child's when their student_key equals the
-- student account id (signed-in learners set exactly that key, see
-- lib/experience/progress.ts → setProgressIdentity).

-- ---------------------------------------------------------------------------
-- 1. Ownership guard
-- ---------------------------------------------------------------------------
create or replace function rafiq.assert_parent_child(p_child_id uuid)
returns uuid
language plpgsql
stable
security definer
set search_path = rafiq, public
as $$
declare
  v_parent uuid;
begin
  if auth.uid() is null then
    raise exception 'not_signed_in';
  end if;

  select p.id into v_parent
  from rafiq.parent_accounts p
  where p.auth_user_id = auth.uid()
  limit 1;

  if v_parent is null then
    raise exception 'not_a_parent';
  end if;

  if not exists (
    select 1 from rafiq.student_accounts s
    where s.id = p_child_id and s.parent_id = v_parent
  ) then
    raise exception 'not_your_child';
  end if;

  return v_parent;
end;
$$;

revoke all on function rafiq.assert_parent_child(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. Per-child overview across all of the caller's children
-- ---------------------------------------------------------------------------
create or replace function rafiq.parent_children_overview()
returns table (
  id uuid,
  full_name text,
  status text,
  points int,
  level_name text,
  login_alias text,
  has_login boolean,
  lessons_total int,
  lessons_started int,
  lessons_completed int,
  avg_score int,
  week_minutes int,
  last_activity_at timestamptz
)
language sql
stable
security definer
set search_path = rafiq, public
as $$
  with me as (
    select p.id as parent_id
    from rafiq.parent_accounts p
    where p.auth_user_id = auth.uid()
    limit 1
  )
  select
    s.id,
    s.full_name,
    s.status,
    s.points,
    l.name,
    s.login_alias,
    (s.auth_user_id is not null),
    coalesce(t2.lessons_total, 0),
    coalesce(t.lessons_started, 0),
    coalesce(t.lessons_completed, 0),
    coalesce(t.avg_score, 0),
    coalesce(t.week_minutes, 0),
    t.last_activity_at
  from rafiq.student_accounts s
  left join rafiq.levels l on l.id = s.level_id
  left join lateral (
    select
      count(distinct lp.lesson_id) as lessons_started,
      count(distinct lp.lesson_id) filter (where lp.passed) as lessons_completed,
      round(avg(
        case when lp.max_score > 0
          then least(100, round(lp.score * 100.0 / lp.max_score))
          else 0 end
      ))::int as avg_score,
      max(lp.updated_at) as last_activity_at,
      coalesce(sum(l2.duration) filter (where lp.updated_at >= now() - interval '7 days'), 0)::int as week_minutes
    from rafiq.lesson_progress lp
    join rafiq.lessons l2 on l2.id = lp.lesson_id and l2.status = 'published'
    where lp.student_key = s.id::text
  ) t on true
  left join lateral (
    select count(*)::int as lessons_total
    from rafiq.lessons l3
    where l3.status = 'published'
      and l3.unit_id in (
        select u.id from rafiq.units u
        join rafiq.subjects sub on sub.id = u.subject_id
        where sub.level_id = s.level_id
      )
  ) t2 on true
  where s.parent_id = (select parent_id from me)
  order by s.created_at;
$$;

revoke all on function rafiq.parent_children_overview() from public, anon;
grant execute on function rafiq.parent_children_overview() to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Subject breakdown for one owned child
-- ---------------------------------------------------------------------------
create or replace function rafiq.child_subject_progress(p_child_id uuid)
returns table (
  subject_id uuid,
  subject_name text,
  icon text,
  tone text,
  lessons_total int,
  lessons_completed int,
  avg_score int
)
language sql
stable
security definer
set search_path = rafiq, public
as $$
  select rafiq.assert_parent_child(p_child_id);

  with mine as (
    select lp.lesson_id, lp.score, lp.max_score, lp.passed
    from rafiq.lesson_progress lp
    where lp.student_key = p_child_id::text
  )
  select
    sub.id,
    sub.name,
    sub.icon,
    sub.tone,
    count(distinct l.id)::int,
    count(distinct l.id) filter (where mp.passed)::int,
    coalesce(round(avg(
      case when mp.max_score > 0
        then least(100, round(mp.score * 100.0 / mp.max_score))
        else 0 end
    )), 0)::int
  from rafiq.subjects sub
  join rafiq.units u on u.subject_id = sub.id
  join rafiq.lessons l on l.unit_id = u.id and l.status = 'published'
  left join mine mp on mp.lesson_id = l.id
  where sub.level_id = (select level_id from rafiq.student_accounts where id = p_child_id)
  group by sub.id, sub.name, sub.icon, sub.tone, sub.sort
  order by sub.sort;
$$;

revoke all on function rafiq.child_subject_progress(uuid) from public, anon;
grant execute on function rafiq.child_subject_progress(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Recent lesson activity for one owned child
-- ---------------------------------------------------------------------------
create or replace function rafiq.child_lesson_activity(p_child_id uuid, p_limit int default 30)
returns table (
  lesson_id uuid,
  lesson_title text,
  subject_name text,
  icon text,
  tone text,
  duration int,
  score int,
  max_score int,
  passed boolean,
  attempts int,
  stage text,
  updated_at timestamptz
)
language sql
stable
security definer
set search_path = rafiq, public
as $$
  select rafiq.assert_parent_child(p_child_id);

  select
    lp.lesson_id,
    l.title,
    sub.name,
    sub.icon,
    sub.tone,
    l.duration,
    lp.score,
    lp.max_score,
    lp.passed,
    lp.attempts,
    lp.stage,
    lp.updated_at
  from rafiq.lesson_progress lp
  join rafiq.lessons l on l.id = lp.lesson_id
  left join rafiq.units u on u.id = l.unit_id
  left join rafiq.subjects sub on sub.id = u.subject_id
  where lp.student_key = p_child_id::text
  order by lp.updated_at desc
  limit greatest(1, least(100, coalesce(p_limit, 30)));
$$;

revoke all on function rafiq.child_lesson_activity(uuid, int) from public, anon;
grant execute on function rafiq.child_lesson_activity(uuid, int) to authenticated;
