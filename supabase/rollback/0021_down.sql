-- Rafiq · rollback for 0021 (units.entry and the primary-curriculum seed).
--
-- Deletes exactly the rows 0021 created — the log carries their ids, so a subject,
-- unit, lesson or question the admin made by hand after the migration is left
-- alone — then drops the seed log and the entry column.
--
-- The deletes are ordered by dependency: questions → the lesson version → the
-- lesson → units → subjects. A row that someone attached data to (a student
-- attempt, a hand-made lesson on a seeded unit) makes the script fail on its
-- foreign key rather than take that data with it; remove that data deliberately
-- and run it again.
--
-- Dropping `units.entry` also loses مدخل values added by hand after 0021.

delete from rafiq.questions q
using rafiq.curriculum_seed_log g
where g.migration = '0021'
  and g.entity = 'question'
  and g.row_id = q.id;

delete from rafiq.lesson_versions v
using rafiq.curriculum_seed_log g
where g.migration = '0021'
  and g.entity = 'lesson_version'
  and g.row_id = v.id;

delete from rafiq.lessons l
using rafiq.curriculum_seed_log g
where g.migration = '0021'
  and g.entity = 'lesson'
  and g.row_id = l.id;

delete from rafiq.units u
using rafiq.curriculum_seed_log g
where g.migration = '0021'
  and g.entity = 'unit'
  and g.row_id = u.id;

delete from rafiq.subjects s
using rafiq.curriculum_seed_log g
where g.migration = '0021'
  and g.entity = 'subject'
  and g.row_id = s.id;

drop table if exists rafiq.curriculum_seed_log;

drop index if exists rafiq.units_subject_entry_idx;
alter table rafiq.units drop column if exists entry;
