-- Rafiq · P6 regression: a parent sets and changes a child's level (0019).
--
-- Reproduces the failure the screen reported — a child created with no level
-- never got one, so rafiq.student_catalog() returned an empty curriculum — and
-- covers the setters 0019 adds:
--   * child_level_options() lists active levels of an active year only, in
--     curriculum order (cycle sort, then level sort);
--   * set_child_level() moves the level, clears it, and keeps progress rows;
--   * another parent's child → not_your_child, unknown id → child_not_found;
--   * a suspended or unknown level → invalid_level;
--   * a non-parent account → not_a_parent;
--   * add_child() refuses a level it would not offer;
--   * anon cannot execute either function.
--
-- Runs after p5_signup_provisioning.sql; roles as in p5.

\set ON_ERROR_STOP on

create or replace function p6_assert(p_ok boolean, p_msg text)
returns void
language plpgsql
as $$
begin
  if p_ok is not true then
    raise exception 'FAILED: %', p_msg;
  end if;
  raise notice 'ok: %', p_msg;
end $$;

create or replace function p6_error(p_sql text)
returns text
language plpgsql
as $$
begin
  execute p_sql;
  return 'none';
exception when others then
  return sqlstate || ':' || sqlerrm;
end $$;

create or replace function p6_as(p_uid uuid)
returns void
language sql
as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, false);
$$;

create or replace function p6_as_anon()
returns void
language sql
as $$
  select set_config('request.jwt.claims', '{"role":"anon"}', false);
$$;

grant execute on function p6_assert(boolean, text) to authenticated, anon;
grant execute on function p6_error(text) to authenticated, anon;
grant execute on function p6_as(uuid) to authenticated, anon;
grant execute on function p6_as_anon() to authenticated, anon;

-- ---------------------------------------------------------------------------
-- 1. Fixtures: two years, four levels across two cycles, two parents, one child each.
-- ---------------------------------------------------------------------------
do $$
declare
  v_primary uuid;
  v_middle uuid;
begin
  select id into v_primary from rafiq.cycles where code = 'primary';
  select id into v_middle from rafiq.cycles where code = 'middle';
  if v_primary is null or v_middle is null then
    raise exception 'p6 needs the 0014 cycle fixtures';
  end if;

  insert into rafiq.academic_years (id, name, active)
  values ('c6000000-0000-0000-0000-000000000001', 'P6 سنة نشطة', true),
         ('c6000000-0000-0000-0000-000000000002', 'P6 سنة موقوفة', false)
  on conflict (id) do nothing;

  insert into rafiq.levels (id, year_id, cycle_id, name, stage, active, sort)
  values
    ('c6000000-0000-0000-0000-000000000010', 'c6000000-0000-0000-0000-000000000001', v_primary, 'P6 مستوى ابتدائي', 'ابتدائي', true, 9),
    ('c6000000-0000-0000-0000-000000000011', 'c6000000-0000-0000-0000-000000000001', v_middle, 'P6 مستوى إعدادي', 'إعدادي', true, 2),
    ('c6000000-0000-0000-0000-000000000012', 'c6000000-0000-0000-0000-000000000001', v_primary, 'P6 مستوى موقوف', 'ابتدائي', false, 1),
    ('c6000000-0000-0000-0000-000000000013', 'c6000000-0000-0000-0000-000000000002', v_primary, 'P6 مستوى سنة موقوفة', 'ابتدائي', true, 1)
  on conflict (id) do nothing;

  insert into auth.users (instance_id, id, aud, role, email, encrypted_password,
                          email_confirmed_at, created_at, updated_at,
                          raw_app_meta_data, raw_user_meta_data,
                          is_sso_user, is_anonymous, deleted_at)
  values
    ('00000000-0000-0000-0000-000000000000', 'c6000000-0000-0000-0000-0000000000a1',
     'authenticated', 'authenticated', 'p6-parent-a@rafiq.test', null, now(), now(), now(),
     '{}'::jsonb, '{}'::jsonb, false, false, null),
    ('00000000-0000-0000-0000-000000000000', 'c6000000-0000-0000-0000-0000000000a2',
     'authenticated', 'authenticated', 'p6-parent-b@rafiq.test', null, now(), now(), now(),
     '{}'::jsonb, '{}'::jsonb, false, false, null),
    ('00000000-0000-0000-0000-000000000000', 'c6000000-0000-0000-0000-0000000000a3',
     'authenticated', 'authenticated', 'p6-student@rafiq.test', null, now(), now(), now(),
     '{}'::jsonb, '{}'::jsonb, false, false, null)
  on conflict (id) do nothing;

  insert into rafiq.parent_accounts (id, auth_user_id, full_name, email, status)
  values
    ('c6000000-0000-0000-0000-0000000000b1', 'c6000000-0000-0000-0000-0000000000a1', 'ولي أمر P6 أ', 'p6-parent-a@rafiq.test', 'active'),
    ('c6000000-0000-0000-0000-0000000000b2', 'c6000000-0000-0000-0000-0000000000a2', 'ولي أمر P6 ب', 'p6-parent-b@rafiq.test', 'active')
  on conflict (id) do nothing;

  insert into rafiq.student_accounts (id, parent_id, full_name, level_id, invite_code)
  values
    ('c6000000-0000-0000-0000-0000000000c1', 'c6000000-0000-0000-0000-0000000000b1', 'طفل P6 أ', null, 'P6AAAAAA'),
    ('c6000000-0000-0000-0000-0000000000c2', 'c6000000-0000-0000-0000-0000000000b2', 'طفل P6 ب', null, 'P6BBBBBB')
  on conflict (id) do nothing;
end $$;

-- ---------------------------------------------------------------------------
-- 2. Grants: signed-in only.
-- ---------------------------------------------------------------------------
do $$
begin
  if has_function_privilege('anon', 'rafiq.child_level_options()', 'execute') then
    raise exception 'anon can execute child_level_options';
  end if;
  if has_function_privilege('anon', 'rafiq.set_child_level(uuid, uuid)', 'execute') then
    raise exception 'anon can execute set_child_level';
  end if;
  if not has_function_privilege('authenticated', 'rafiq.child_level_options()', 'execute') then
    raise exception 'authenticated cannot execute child_level_options';
  end if;
  if not has_function_privilege('authenticated', 'rafiq.set_child_level(uuid, uuid)', 'execute') then
    raise exception 'authenticated cannot execute set_child_level';
  end if;
  raise notice 'ok: 0019 functions are authenticated-only';
end $$;

-- ---------------------------------------------------------------------------
-- 3. Options: active levels of an active year, in curriculum order.
-- ---------------------------------------------------------------------------
do $$
declare
  v_ordered boolean;
  v_names text[];
begin
  perform p6_as('c6000000-0000-0000-0000-0000000000a1');

  select array_agg(o.name order by o.ord) into v_names
  from (
    select name, row_number() over () as ord
    from rafiq.child_level_options()
  ) o
  where o.name like 'P6%';

  perform p6_assert(
    coalesce(array_length(v_names, 1), 0) = 2,
    'options list only the two active levels of the active year'
  );
  perform p6_assert(
    'P6 مستوى ابتدائي' = any (v_names),
    'the active level is offered'
  );
  perform p6_assert(
    not ('P6 مستوى موقوف' = any (v_names)),
    'a suspended level is not offered'
  );
  perform p6_assert(
    not ('P6 مستوى سنة موقوفة' = any (v_names)),
    'a level of an inactive year is not offered'
  );

  select (array_agg(o.id order by o.ord))[1] = 'c6000000-0000-0000-0000-000000000010'
    into v_ordered
  from (
    select id, row_number() over () as ord
    from rafiq.child_level_options()
    where id in ('c6000000-0000-0000-0000-000000000010',
                 'c6000000-0000-0000-0000-000000000011')
  ) o;

  perform p6_assert(v_ordered is true, 'cycle sort orders the list before level sort');
end $$;

-- ---------------------------------------------------------------------------
-- 4. set_child_level moves and clears the level.
-- ---------------------------------------------------------------------------
do $$
declare
  v_row record;
  v_children record;
  v_found boolean := false;
begin
  perform p6_as('c6000000-0000-0000-0000-0000000000a1');

  select * into v_row
  from rafiq.set_child_level('c6000000-0000-0000-0000-0000000000c1',
                             'c6000000-0000-0000-0000-000000000010');
  perform p6_assert(v_row.level_id = 'c6000000-0000-0000-0000-000000000010',
                    'set_child_level returns the new level');
  perform p6_assert(v_row.level_name = 'P6 مستوى ابتدائي',
                    'set_child_level returns the new level name');

  for v_children in select * from rafiq.my_children() loop
    if v_children.id = 'c6000000-0000-0000-0000-0000000000c1' then
      v_found := v_children.level_id = 'c6000000-0000-0000-0000-000000000010';
    end if;
  end loop;
  perform p6_assert(v_found, 'my_children shows the level the parent set');

  -- Older progress is not tied to the level and must survive the change.
  insert into rafiq.lesson_progress (lesson_id, student_key, student_name, score, max_score, passed)
  select l.id, 'c6000000-0000-0000-0000-0000000000c1', 'طفل P6 أ', 3, 5, true
  from rafiq.lessons l
  where l.status = 'published'
  limit 1
  on conflict (lesson_id, student_key) do nothing;

  select * into v_row
  from rafiq.set_child_level('c6000000-0000-0000-0000-0000000000c1',
                             'c6000000-0000-0000-0000-000000000011');
  perform p6_assert(v_row.level_id = 'c6000000-0000-0000-0000-000000000011',
                    'the level can be changed again');
  perform p6_assert(
    exists (
      select 1 from rafiq.lesson_progress
      where student_key = 'c6000000-0000-0000-0000-0000000000c1'
    ),
    'changing the level keeps the progress rows'
  );

  select * into v_row
  from rafiq.set_child_level('c6000000-0000-0000-0000-0000000000c1', null);
  perform p6_assert(v_row.level_id is null, 'null clears the level');
  perform p6_assert(v_row.level_name is null, 'cleared level has no name');
  perform p6_assert(
    (select level_id is null from rafiq.student_accounts
      where id = 'c6000000-0000-0000-0000-0000000000c1'),
    'the cleared level is stored'
  );
end $$;

-- ---------------------------------------------------------------------------
-- 5. Refusals: wrong parent, unknown child, bad level, wrong role.
-- ---------------------------------------------------------------------------
do $$
declare
  v_err text;
begin
  perform p6_as('c6000000-0000-0000-0000-0000000000a1');

  v_err := p6_error($sql$select rafiq.set_child_level('c6000000-0000-0000-0000-0000000000c2', 'c6000000-0000-0000-0000-000000000010')$sql$);
  perform p6_assert(v_err like '%not_your_child%', 'another parent''s child is refused');

  v_err := p6_error($sql$select rafiq.set_child_level('c6000000-0000-0000-0000-0000000000ff', 'c6000000-0000-0000-0000-000000000010')$sql$);
  perform p6_assert(v_err like '%child_not_found%', 'an unknown child id is refused');

  v_err := p6_error($sql$select rafiq.set_child_level('c6000000-0000-0000-0000-0000000000c1', 'c6000000-0000-0000-0000-000000000012')$sql$);
  perform p6_assert(v_err like '%invalid_level%', 'a suspended level is refused');

  v_err := p6_error($sql$select rafiq.set_child_level('c6000000-0000-0000-0000-0000000000c1', 'c6000000-0000-0000-0000-000000000013')$sql$);
  perform p6_assert(v_err like '%invalid_level%', 'a level of an inactive year is refused');

  v_err := p6_error($sql$select rafiq.set_child_level('c6000000-0000-0000-0000-0000000000c1', 'c6000000-0000-0000-0000-0000000000ff')$sql$);
  perform p6_assert(v_err like '%invalid_level%', 'an unknown level id is refused');

  perform p6_as('c6000000-0000-0000-0000-0000000000a3');
  v_err := p6_error($sql$select rafiq.set_child_level('c6000000-0000-0000-0000-0000000000c1', null)$sql$);
  perform p6_assert(v_err like '%not_a_parent%', 'a non-parent account is refused');

  perform p6_assert(
    (select level_id is null from rafiq.student_accounts
      where id = 'c6000000-0000-0000-0000-0000000000c2'),
    'a refused call changes nothing'
  );
end $$;

-- ---------------------------------------------------------------------------
-- 6. add_child: a level is accepted only when it would be offered.
-- ---------------------------------------------------------------------------
do $$
declare
  v_err text;
  v_id uuid;
begin
  perform p6_as('c6000000-0000-0000-0000-0000000000a1');

  v_err := p6_error($sql$select rafiq.add_child('طفل مستوى موقوف', 'c6000000-0000-0000-0000-000000000012')$sql$);
  perform p6_assert(v_err like '%invalid_level%', 'add_child refuses a suspended level');
  perform p6_assert(
    not exists (select 1 from rafiq.student_accounts where full_name = 'طفل مستوى موقوف'),
    'the refused child is not created'
  );

  select rafiq.add_child('طفل بمستوى', 'c6000000-0000-0000-0000-000000000010') into v_id;
  perform p6_assert(v_id is not null, 'add_child accepts an offered level');
  perform p6_assert(
    (select level_id from rafiq.student_accounts where id = v_id)
      = 'c6000000-0000-0000-0000-000000000010',
    'the new child keeps the chosen level'
  );

  select rafiq.add_child('طفل بلا مستوى', null) into v_id;
  perform p6_assert(
    (select level_id is null from rafiq.student_accounts where id = v_id),
    'add_child still accepts no level'
  );
end $$;

select p6_as_anon();
