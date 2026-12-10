-- Rafiq · rollback for 0014_curriculum.sql (local use only).
--
-- Drops everything 0014 added and restores the 0001 shape of the lesson
-- workflow. It deliberately does NOT re-grant EXECUTE to PUBLIC: the F5
-- hardening from 0009/0013 must survive a rollback.
--
-- Order matters: dependent objects first, then columns, then the status
-- constraint, then the previous publish_lesson.

begin;

-- 1. Workflow RPCs back to the 0001 behaviour -------------------------------
create or replace function rafiq.publish_lesson(p_lesson_id uuid, p_note text default null)
returns int
language plpgsql
security definer
set search_path = rafiq, pg_temp
as $$
declare
  l rafiq.lessons;
  v int;
begin
  if not rafiq.is_super_admin() then
    raise exception 'not_authorized';
  end if;

  select * into l from rafiq.lessons where id = p_lesson_id for update;
  if not found then
    raise exception 'lesson_not_found';
  end if;

  v := coalesce(l.published_version, 0) + 1;

  insert into rafiq.lesson_versions(lesson_id, version, title, summary, duration, content, objectives, skills, note, created_by)
  values (l.id, v, l.title, l.summary, l.duration, l.content, l.objectives, l.skills, p_note, auth.uid());

  update rafiq.lessons
  set status = 'published', published_version = v, published_at = now()
  where id = l.id;

  return v;
end;
$$;

revoke all on function rafiq.publish_lesson(uuid, text) from public;
grant execute on function rafiq.publish_lesson(uuid, text) to authenticated;

drop function if exists rafiq.reject_lesson(uuid, text);
drop function if exists rafiq.approve_lesson(uuid, text);
drop function if exists rafiq.submit_lesson_for_review(uuid, text);
drop function if exists rafiq.student_catalog();
drop function if exists rafiq.student_skill_state(text);
drop function if exists rafiq.record_student_attempt(uuid, uuid, boolean, jsonb, int);

drop trigger if exists class_sessions_default_subject on rafiq.class_sessions;
drop function if exists rafiq.class_session_default_subject();

drop trigger if exists levels_default_cycle on rafiq.levels;
drop function if exists rafiq.level_default_cycle();

-- 2. Lesson status back to the three 0001 values ----------------------------
update rafiq.lessons set status = 'draft'
where status in ('ai_draft', 'in_review', 'approved', 'archived');

alter table rafiq.lessons drop constraint if exists lessons_status_check;
alter table rafiq.lessons
  add constraint lessons_status_check check (status in ('draft', 'published', 'hidden'));

-- 3. New tables --------------------------------------------------------------
drop table if exists rafiq.class_sessions;
drop table if exists rafiq.student_attempts;
drop table if exists rafiq.lesson_media;
drop table if exists rafiq.import_items;
drop table if exists rafiq.book_imports;
drop table if exists rafiq.lesson_reviews;
drop table if exists rafiq.lesson_skills;
drop table if exists rafiq.skills;
drop table if exists rafiq.terms;
drop table if exists rafiq.cycles;

-- 4. Columns added to existing tables ----------------------------------------
alter table rafiq.questions drop constraint if exists questions_status_check;
alter table rafiq.questions
  drop column if exists skill_id,
  drop column if exists status,
  drop column if exists source,
  drop column if exists reviewed_by,
  drop column if exists reviewed_at;

alter table rafiq.units drop column if exists term_id;
alter table rafiq.levels drop column if exists cycle_id;

alter table rafiq.academic_years drop column if exists archived_at;
alter table rafiq.levels drop column if exists archived_at;
alter table rafiq.subjects drop column if exists archived_at;
alter table rafiq.units drop column if exists archived_at;
alter table rafiq.lessons drop column if exists archived_at;

commit;
