-- Rafiq · 0019: a parent sets and changes a child's school level.
--
-- 0010 gave add_child(p_level_id) an optional level, but no screen sent one and
-- nothing could change it afterwards, so every child stayed at level_id = null
-- and rafiq.student_catalog() returned an empty curriculum
-- (0014_curriculum.sql:578-580). This adds the list a parent picks from and the
-- setter the edit dialog calls. Nothing is deleted: the child row and its
-- progress stay, only level_id moves.

-- ---------------------------------------------------------------------------
-- 1. The levels a parent may pick from
-- ---------------------------------------------------------------------------
-- Active levels of an active academic year, ordered the way the curriculum is
-- taught: cycle sort, then level sort. security definer because it filters on
-- the year and cycle, which the learner-facing RLS on rafiq.levels does not
-- expose; the function returns only id, name and stage.
create or replace function rafiq.child_level_options()
returns table (id uuid, name text, stage text)
language sql
stable
security definer
set search_path = rafiq, public
as $$
  select l.id, l.name, l.stage
  from rafiq.levels l
  join rafiq.academic_years y on y.id = l.year_id
  left join rafiq.cycles c on c.id = l.cycle_id
  where l.active
    and y.active
  order by coalesce(c.sort, 0), l.sort, l.name;
$$;

revoke all on function rafiq.child_level_options() from public;
grant execute on function rafiq.child_level_options() to authenticated;

-- ---------------------------------------------------------------------------
-- 2. Set a child's level
-- ---------------------------------------------------------------------------
-- Only the child's own parent may call it (not_your_child), the target must be
-- one of child_level_options() (invalid_level), and p_level_id = null clears
-- the level instead of guessing one. Returns the row so the screen can refresh
-- without a second round trip.
create or replace function rafiq.set_child_level(p_child_id uuid, p_level_id uuid)
returns table (id uuid, full_name text, level_id uuid, level_name text)
language plpgsql
security definer
set search_path = rafiq, public
as $$
declare
  v_parent uuid := rafiq.require_parent();
  v_child rafiq.student_accounts%rowtype;
  v_level_name text;
begin
  if p_child_id is null then
    raise exception 'child_not_found';
  end if;

  if not exists (select 1 from rafiq.student_accounts s where s.id = p_child_id) then
    raise exception 'child_not_found';
  end if;

  select * into v_child
  from rafiq.student_accounts s
  where s.id = p_child_id
    and s.parent_id = v_parent;

  if not found then
    raise exception 'not_your_child';
  end if;

  if p_level_id is not null then
    select o.name into v_level_name
    from rafiq.child_level_options() o
    where o.id = p_level_id;

    if v_level_name is null then
      raise exception 'invalid_level';
    end if;
  end if;

  update rafiq.student_accounts s
     set level_id = p_level_id,
         updated_at = now()
   where s.id = v_child.id;

  return query
    select s.id, s.full_name, s.level_id, l.name
    from rafiq.student_accounts s
    left join rafiq.levels l on l.id = s.level_id
    where s.id = v_child.id;
end;
$$;

revoke all on function rafiq.set_child_level(uuid, uuid) from public;
grant execute on function rafiq.set_child_level(uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 3. add_child refuses a level it would not offer
-- ---------------------------------------------------------------------------
-- Same signature and body as 0010_accounts_identity.sql:421, plus the check, so
-- a stale level id or an inactive level can no longer create a child with an
-- empty curriculum.
create or replace function rafiq.add_child(p_name text, p_level_id uuid default null)
returns uuid
language plpgsql
security definer
set search_path = rafiq, public
as $$
declare
  v_parent uuid := rafiq.require_parent();
  v_limit int;
  v_count int;
  v_code text;
  v_id uuid;
  v_try int := 0;
begin
  if p_name is null or length(trim(p_name)) < 2 then
    raise exception 'invalid_child_name';
  end if;

  if p_level_id is not null and not exists (
    select 1 from rafiq.child_level_options() o where o.id = p_level_id
  ) then
    raise exception 'invalid_level';
  end if;

  select children_limit into v_limit from rafiq.parent_accounts where id = v_parent;
  select count(*) into v_count from rafiq.student_accounts where parent_id = v_parent;

  if v_count >= coalesce(v_limit, 4) then
    raise exception 'children_limit_reached';
  end if;

  loop
    v_try := v_try + 1;
    v_code := rafiq.random_code(8);
    exit when not exists (select 1 from rafiq.student_accounts where invite_code = v_code);
    if v_try >= 10 then
      raise exception 'code_generation_failed';
    end if;
  end loop;

  insert into rafiq.student_accounts (parent_id, full_name, level_id, invite_code)
  values (v_parent, trim(p_name), p_level_id, v_code)
  returning id into v_id;

  return v_id;
end;
$$;

revoke all on function rafiq.add_child(text, uuid) from public;
grant execute on function rafiq.add_child(text, uuid) to authenticated;
