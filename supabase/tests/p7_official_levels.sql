-- Rafiq · P7 regression: the official 12-level ladder (0020).
--
-- Staging carried two demo levels, so the parent's "add child" list offered two
-- choices and the middle and qualifying-secondary cycles were absent. 0020
-- seeds the ladder into the years that are active when it runs and renames the
-- demo rows in place; this test covers what it promises:
--   * 12 official levels per seeded year, each once, no legacy name left;
--   * each level sits in its cycle with the ladder sort (1..6, 1..3, 1..3);
--   * the demo subjects still hang off the renamed level (links kept);
--   * child_level_options() returns them in curriculum order;
--   * levels of a year created later (p6) keep their name, sort and state;
--   * the seed log is not readable by anon or authenticated.
--
-- Runs after p6_child_level.sql.

\set ON_ERROR_STOP on

create or replace function p7_assert(p_ok boolean, p_msg text)
returns void
language plpgsql
as $$
begin
  if p_ok is not true then
    raise exception 'FAILED: %', p_msg;
  end if;
  raise notice 'ok: %', p_msg;
end $$;

create or replace function p7_as(p_uid uuid)
returns void
language sql
as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, false);
$$;

grant execute on function p7_assert(boolean, text) to authenticated;
grant execute on function p7_as(uuid) to authenticated;

do $$
declare
  v_year uuid;
  v_names text[];
  v_bad text;
  v_expected text[] := array[
    'السنة الأولى ابتدائي (التحضيري)',
    'السنة الثانية ابتدائي',
    'السنة الثالثة ابتدائي',
    'السنة الرابعة ابتدائي',
    'السنة الخامسة ابتدائي',
    'السنة السادسة ابتدائي',
    'السنة الأولى إعدادي',
    'السنة الثانية إعدادي',
    'السنة الثالثة إعدادي',
    'الجذع المشترك',
    'السنة الأولى باكالوريا',
    'السنة الثانية باكالوريا'
  ];
begin
  -- -------------------------------------------------------------------------
  -- 1. The seeded year: the rename kept the demo level, so it is the anchor.
  -- -------------------------------------------------------------------------
  select l.year_id into v_year
  from rafiq.levels l
  where l.name = 'السنة الثالثة ابتدائي'
  limit 1;

  perform p7_assert(v_year is not null, 'the demo level was renamed to السنة الثالثة ابتدائي');

  perform p7_assert(
    (select count(*) from rafiq.levels where year_id = v_year and name = any (v_expected)) = 12,
    'the seeded year carries all twelve official levels'
  );
  perform p7_assert(
    (select count(distinct name) from rafiq.levels where year_id = v_year and name = any (v_expected)) = 12,
    'no official level is duplicated in the seeded year'
  );
  perform p7_assert(
    (select count(*) from rafiq.levels where year_id = v_year and active and name = any (v_expected)) = 12,
    'all twelve official levels are active'
  );
  perform p7_assert(
    not exists (
      select 1 from rafiq.levels
      where year_id = v_year
        and trim(name) in ('مستوى الأولى ابتدائي', 'الثالث ابتدائي', 'الرابع ابتدائي')
    ),
    'no legacy name is left in the seeded year'
  );

  -- -------------------------------------------------------------------------
  -- 2. Cycle and sort: the order the parent sees comes from these two columns.
  -- -------------------------------------------------------------------------
  select string_agg(w.name, ', ' order by w.name) into v_bad
  from (values
    ('ابتدائي', 'السنة الأولى ابتدائي (التحضيري)', 1),
    ('ابتدائي', 'السنة الثانية ابتدائي', 2),
    ('ابتدائي', 'السنة الثالثة ابتدائي', 3),
    ('ابتدائي', 'السنة الرابعة ابتدائي', 4),
    ('ابتدائي', 'السنة الخامسة ابتدائي', 5),
    ('ابتدائي', 'السنة السادسة ابتدائي', 6),
    ('إعدادي', 'السنة الأولى إعدادي', 1),
    ('إعدادي', 'السنة الثانية إعدادي', 2),
    ('إعدادي', 'السنة الثالثة إعدادي', 3),
    ('ثانوي تأهيلي', 'الجذع المشترك', 1),
    ('ثانوي تأهيلي', 'السنة الأولى باكالوريا', 2),
    ('ثانوي تأهيلي', 'السنة الثانية باكالوريا', 3)
  ) as w(stage, name, sort)
  left join rafiq.levels l on l.year_id = v_year and l.name = w.name
  left join rafiq.cycles c on c.id = l.cycle_id
  where l.id is null
     or l.stage is distinct from w.stage
     or c.stage is distinct from w.stage
     or l.sort is distinct from w.sort;

  perform p7_assert(v_bad is null, 'every level sits in its cycle stage with the ladder sort');

  -- -------------------------------------------------------------------------
  -- 3. Nothing that pointed at the demo level was lost.
  -- -------------------------------------------------------------------------
  perform p7_assert(
    (select count(*)
     from rafiq.subjects s
     join rafiq.levels l on l.id = s.level_id
     where l.name = 'السنة الثالثة ابتدائي'
       and s.name in ('الرياضيات', 'اللغة العربية')) = 2,
    'the demo subjects still hang off the renamed level'
  );

  -- -------------------------------------------------------------------------
  -- 4. Levels of a year created after the migration are untouched.
  -- -------------------------------------------------------------------------
  perform p7_assert(
    (select count(*) from rafiq.levels
     where id in ('c6000000-0000-0000-0000-000000000010',
                  'c6000000-0000-0000-0000-000000000011',
                  'c6000000-0000-0000-0000-000000000012',
                  'c6000000-0000-0000-0000-000000000013')) = 4,
    'levels of a later year are still there'
  );
  perform p7_assert(
    exists (
      select 1 from rafiq.levels
      where id = 'c6000000-0000-0000-0000-000000000010'
        and name = 'P6 مستوى ابتدائي'
        and sort = 9
        and active
    ),
    'a later level keeps its name, sort and state'
  );

  -- -------------------------------------------------------------------------
  -- 5. The parent's list: the twelve, in curriculum order.
  -- -------------------------------------------------------------------------
  perform p7_as('c6000000-0000-0000-0000-0000000000a1');

  select array_agg(o.name order by o.ord) into v_names
  from (
    select name, row_number() over () as ord
    from rafiq.child_level_options()
  ) o
  where o.name = any (v_expected);

  perform p7_assert(
    v_names = v_expected,
    'child_level_options lists the twelve levels in curriculum order'
  );

  -- -------------------------------------------------------------------------
  -- 6. The seed log stays internal.
  -- -------------------------------------------------------------------------
  perform p7_assert(
    not has_table_privilege('anon', 'rafiq.level_seed_log', 'select')
      and not has_table_privilege('authenticated', 'rafiq.level_seed_log', 'select'),
    'the seed log is not readable by anon or authenticated'
  );
end $$;
