-- Rollback for 0024: drop the editorial plan column and its shape guard.
alter table if exists rafiq.lessons
  drop constraint if exists lessons_plan_is_object;

alter table if exists rafiq.lessons
  drop column if exists plan;
