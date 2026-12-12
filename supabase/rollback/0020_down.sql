-- Rafiq · rollback for 0020 (official level ladder).
--
-- Deletes exactly the levels 0020 inserted — the log carries their ids, so a
-- level the admin created by hand under one of those names is left alone — and
-- restores the names and sorts the migration renamed. A level that something
-- was attached to after the migration (a subject, a child) makes the delete
-- fail on its foreign key rather than take that data with it: remove those
-- links deliberately and run this again.

update rafiq.levels l
set name = g.previous_name,
    sort = g.previous_sort
from rafiq.level_seed_log g
where g.migration = '0020'
  and g.action = 'renamed'
  and g.level_id = l.id
  and g.previous_name is not null;

delete from rafiq.levels l
using rafiq.level_seed_log g
where g.migration = '0020'
  and g.action = 'inserted'
  and g.level_id = l.id;

delete from rafiq.level_seed_log where migration = '0020';

drop table if exists rafiq.level_seed_log;
