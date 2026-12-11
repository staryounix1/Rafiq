-- Rafiq · rollback for 0019 (child level).
--
-- Drops the two new functions and restores add_child to its 0010 body, which
-- accepted any p_level_id without checking it. Children already moved to a
-- level keep it: only the code goes back, no row is touched.

drop function if exists rafiq.set_child_level(uuid, uuid);
drop function if exists rafiq.child_level_options();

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
