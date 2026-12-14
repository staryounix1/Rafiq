-- Rollback for 0025: drop the next-lesson lookup used by the parent home.
drop function if exists rafiq.child_next_lesson(uuid);
