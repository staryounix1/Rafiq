-- Rafiq · 0020: the official school ladder (12 levels).
--
-- 0001 seeded two demo levels (الثالث/الرابع ابتدائي), so the parent's
-- "add child" dialog offered almost nothing and the middle and qualifying
-- secondary cycles had no level at all. This puts the national ladder into
-- every active school year: 6 primary, 3 middle, 3 qualifying-secondary
-- levels, attached to their cycle.
--
-- The legacy rows are renamed onto the official names instead of duplicated,
-- so subjects, units, lessons, progress and children keep their level_id:
-- children see the same curriculum after the change as before it.
--
-- Ordering: child_level_options() sorts by cycle sort then level sort
-- (0019_child_level.sql:30), so every level is renumbered inside its cycle —
-- 1..6 primary, 1..3 middle, 1..3 qualifying secondary.
--
-- Idempotent. rafiq.levels has no unique key on (year_id, name) (0001 created
-- none, and one would stop an archived level being re-created under its old
-- name), so rows are matched with exists/select instead of ON CONFLICT.
--
-- Nothing is deleted; only names, sorts, cycles and new rows change.

-- ---------------------------------------------------------------------------
-- 0. What this migration added or renamed, so 0020_down can undo exactly that
-- ---------------------------------------------------------------------------
create table if not exists rafiq.level_seed_log (
  migration text not null,
  level_id uuid not null,
  year_id uuid not null,
  action text not null check (action in ('inserted', 'renamed')),
  previous_name text,
  previous_sort int,
  created_at timestamptz not null default now(),
  primary key (migration, level_id, action)
);

alter table rafiq.level_seed_log enable row level security;
revoke all on table rafiq.level_seed_log from anon, authenticated;

comment on table rafiq.level_seed_log is
  'Levels a seed migration added or renamed, so its rollback restores exactly that state.';

-- ---------------------------------------------------------------------------
-- 1. Seed
-- ---------------------------------------------------------------------------
do $$
declare
  v_year uuid;
  v_id uuid;
  v_old text;
  v_new text;
  v_cycle_code text;
  v_cycle_id uuid;
  v_stage text;
  v_sort int;
begin
  for v_year in
    select y.id from rafiq.academic_years y where y.active order by y.sort, y.name
  loop
    -- 1a. Legacy demo names onto the official ones, only when the official
    --     name is still free (a second row with the same name would confuse
    --     the picker more than the old name did).
    for v_old, v_new in
      select * from (values
        ('مستوى الأولى ابتدائي', 'السنة الأولى ابتدائي (التحضيري)'),
        ('الثالث ابتدائي', 'السنة الثالثة ابتدائي'),
        ('الرابع ابتدائي', 'السنة الرابعة ابتدائي')
      ) as m(old_name, new_name)
    loop
      select l.id into v_id
      from rafiq.levels l
      where l.year_id = v_year
        and trim(l.name) = v_old
        and not exists (
          select 1 from rafiq.levels o
          where o.year_id = l.year_id and o.name = v_new
        )
      order by l.sort, l.created_at
      limit 1;

      if v_id is not null then
        insert into rafiq.level_seed_log (migration, level_id, year_id, action, previous_name, previous_sort)
        select '0020', l.id, l.year_id, 'renamed', l.name, l.sort
        from rafiq.levels l
        where l.id = v_id
        on conflict do nothing;

        update rafiq.levels set name = v_new where id = v_id;
      end if;
      v_id := null;
    end loop;

    -- 1b. The ladder itself: insert the missing levels and re-order the ones
    --     that are already there.
    for v_cycle_code, v_new, v_sort in
      select * from (values
        ('primary', 'السنة الأولى ابتدائي (التحضيري)', 1),
        ('primary', 'السنة الثانية ابتدائي', 2),
        ('primary', 'السنة الثالثة ابتدائي', 3),
        ('primary', 'السنة الرابعة ابتدائي', 4),
        ('primary', 'السنة الخامسة ابتدائي', 5),
        ('primary', 'السنة السادسة ابتدائي', 6),
        ('middle', 'السنة الأولى إعدادي', 1),
        ('middle', 'السنة الثانية إعدادي', 2),
        ('middle', 'السنة الثالثة إعدادي', 3),
        ('high', 'الجذع المشترك', 1),
        ('high', 'السنة الأولى باكالوريا', 2),
        ('high', 'السنة الثانية باكالوريا', 3)
      ) as m(cycle_code, name, sort)
    loop
      select c.id, c.stage into v_cycle_id, v_stage
      from rafiq.cycles c
      where c.code = v_cycle_code;

      if v_cycle_id is null then
        raise warning '0020: cycle % is missing, skipped %', v_cycle_code, v_new;
        continue;
      end if;

      select l.id into v_id
      from rafiq.levels l
      where l.year_id = v_year and l.name = v_new
      order by l.created_at
      limit 1;

      if v_id is null then
        insert into rafiq.levels (year_id, cycle_id, name, stage, sort)
        values (v_year, v_cycle_id, v_new, v_stage, v_sort)
        returning id into v_id;

        insert into rafiq.level_seed_log (migration, level_id, year_id, action)
        values ('0020', v_id, v_year, 'inserted')
        on conflict do nothing;
      else
        update rafiq.levels
        set cycle_id = v_cycle_id,
            stage = v_stage,
            sort = v_sort
        where id = v_id
          and (cycle_id is distinct from v_cycle_id
            or stage is distinct from v_stage
            or sort is distinct from v_sort);
      end if;
      v_id := null;
    end loop;
  end loop;
end $$;
