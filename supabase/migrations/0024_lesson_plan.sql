-- ---------------------------------------------------------------------------
-- Rafiq · 0024 — the editorial plan of a lesson (sessions and their stages).
--
-- The live lesson creator builds a lesson as sessions, and each session as ordered
-- stages that spell out the teacher's role and the learner's role. Until now a
-- lesson had nowhere to keep that structure: `content` holds what the student
-- reads and `objectives` the goals, and neither can carry a stage with two roles.
--
-- `plan` is editorial, not student-facing: the player never reads it, so
-- publish_lesson is unchanged and lesson_versions keeps snapshotting exactly what
-- students see. Shape:
--
--   {"sessions":[{"id","title","minutes",
--                 "stages":[{"id","title","minutes","teacher","learner","tool"}]}]}
--
-- Idempotent: safe to re-run, and safe on a database that already holds lessons.
-- ---------------------------------------------------------------------------

alter table rafiq.lessons
  add column if not exists plan jsonb not null default '{}'::jsonb;

comment on column rafiq.lessons.plan is
  'Editorial plan written by the admin lesson creator: {"sessions":[{"id","title","minutes","stages":[{"id","title","minutes","teacher","learner","tool"}]}]}. Never read by the student player.';

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'lessons_plan_is_object'
      and conrelid = 'rafiq.lessons'::regclass
  ) then
    alter table rafiq.lessons
      add constraint lessons_plan_is_object
      check (jsonb_typeof(plan) = 'object');
  end if;
end $$;
