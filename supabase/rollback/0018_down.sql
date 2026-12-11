-- Rafiq · rollback for 0018 (sign-up provisioning).
--
-- Restores the 0010 shape: the pre-0018 handle_new_user body, no signup_health view and no
-- accounts 0018 created. Rows an operator linked or created by hand afterwards are kept —
-- only the account ids recorded in rafiq.signup_repairs are deleted.
--
-- The trigger is dropped only when 0018 created it (marker in rafiq.signup_provisioning_state);
-- a trigger that 0010 had already installed is left in place.

do $$
declare
  v_trigger_created boolean := false;
  v_parents int := 0;
  v_teachers int := 0;
begin
  if to_regclass('rafiq.signup_provisioning_state') is not null then
    select s.trigger_created
      into v_trigger_created
    from rafiq.signup_provisioning_state s
    where s.migration = '0018_signup_provisioning'
    limit 1;
  end if;

  v_trigger_created := coalesce(v_trigger_created, false);

  if to_regclass('rafiq.signup_repairs') is not null then
    with gone as (
      delete from rafiq.parent_accounts p
      using rafiq.signup_repairs r
      where r.role = 'parent' and p.id = r.account_id
      returning p.id
    )
    select count(*) into v_parents from gone;

    with gone as (
      delete from rafiq.teacher_accounts t
      using rafiq.signup_repairs r
      where r.role = 'teacher' and t.id = r.account_id
      returning t.id
    )
    select count(*) into v_teachers from gone;

    drop table rafiq.signup_repairs;
  end if;

  drop view if exists rafiq.signup_health;

  drop function if exists rafiq.provision_missing_accounts();

  drop table if exists rafiq.signup_provisioning_state;

  raise notice '0018_down: removed % parent and % teacher row(s) created by 0018',
    v_parents, v_teachers;

  if v_trigger_created then
    begin
      execute 'drop trigger if exists on_auth_user_created on auth.users';
    exception
      when insufficient_privilege then
        raise notice '0018_down: could not drop on_auth_user_created (%)', sqlerrm;
    end;
  end if;
end;
$$;

-- The 0010 body, unchanged: a duplicate address refuses the sign-up instead of being absorbed.
create or replace function rafiq.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = rafiq, public
as $$
declare
  v_role text := coalesce(new.raw_user_meta_data ->> 'rafiq_role', '');
  v_name text := nullif(trim(coalesce(new.raw_user_meta_data ->> 'full_name', '')), '');
  v_email text := lower(coalesce(new.email, ''));
begin
  if v_email = '' then
    return new;
  end if;

  -- Teacher: always created pending, never active and never with admin rights.
  if v_role = 'teacher' then
    -- A pre-existing row is never linked automatically (decision 2). Refusing the insert
    -- here also keeps the sign-up atomic: without a row the account would be stranded.
    if exists (select 1 from rafiq.teacher_accounts where lower(email) = v_email) then
      raise exception 'rafiq_email_in_use'
        using errcode = 'unique_violation',
              hint = 'Link the existing teacher row from the Super Admin panel.';
    end if;
    insert into rafiq.teacher_accounts (auth_user_id, full_name, email, status)
    values (new.id, coalesce(v_name, split_part(v_email, '@', 1)), v_email, 'pending');
    return new;
  end if;

  -- Parent. Any other metadata key (role, is_super_admin, parent_id, ...) is ignored.
  if v_role = 'parent' then
    if exists (select 1 from rafiq.parent_accounts where lower(email) = v_email) then
      raise exception 'rafiq_email_in_use'
        using errcode = 'unique_violation',
              hint = 'Link the existing parent row from the Super Admin panel.';
    end if;
    insert into rafiq.parent_accounts (auth_user_id, full_name, email, status)
    values (new.id, coalesce(v_name, split_part(v_email, '@', 1)), v_email, 'active');
    return new;
  end if;

  -- Students are created by the account gateway through the Auth Admin API; their metadata
  -- already carries rafiq_role = 'student', so nothing is inserted here.
  return new;
end;
$$;

revoke all on function rafiq.handle_new_user() from public, anon, authenticated;
