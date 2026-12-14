-- ---------------------------------------------------------------------------
-- Rafiq · 0025 — the next lesson waiting for one of a parent's children.
--
-- The parent home asks for something warm and concrete to do today, with a real
-- lesson name instead of a made-up one. That answer has to come from the child's
-- own level and their own progress, so it lives here as one read-only function
-- next to the other parent insights (0012).
--
-- `child_next_lesson` returns the first published lesson of the child's level
-- that the child has not passed, ordered by subject, then unit, then lesson —
-- the same walk the student catalog follows. Ownership is enforced through
-- `assert_parent_child`, and only `authenticated` may execute it.
--
-- Idempotent: safe to re-run, and safe on a database that already holds lessons.
-- ---------------------------------------------------------------------------

create or replace function rafiq.child_next_lesson(p_child_id uuid)
returns table (
  lesson_id uuid,
  lesson_title text,
  subject_name text,
  unit_name text,
  duration int
)
language sql
stable
security definer
set search_path = rafiq, public
as $$
  select rafiq.assert_parent_child(p_child_id);

  select
    l.id,
    l.title,
    sub.name,
    u.title,
    l.duration
  from rafiq.lessons l
  join rafiq.units u on u.id = l.unit_id
  join rafiq.subjects sub on sub.id = u.subject_id
  where l.status = 'published'
    and sub.active
    and u.active
    and sub.level_id = (
      select sa.level_id from rafiq.student_accounts sa where sa.id = p_child_id
    )
    and not exists (
      select 1
      from rafiq.lesson_progress lp
      where lp.lesson_id = l.id
        and lp.student_key = p_child_id::text
        and lp.passed
    )
  order by sub.sort, u.sort, l.sort, l.created_at
  limit 1;
$$;

comment on function rafiq.child_next_lesson(uuid) is
  'First published lesson of the child''s level that they have not passed, ordered by subject, unit, lesson. Raises when the caller is not the child''s parent.';

revoke all on function rafiq.child_next_lesson(uuid) from public, anon;
grant execute on function rafiq.child_next_lesson(uuid) to authenticated;
