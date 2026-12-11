-- Rafiq · 0018: sign-up provisioning — install the trigger verifiably, repair the accounts
-- that were already created without a platform row, and keep the gap visible.
--
-- Why this file exists (diagnosis of the parent sign-up on staging, 2026-12-11):
-- the browser got a session from supabase.auth.signUp() and the platform then showed
-- “لا يوجد حساب منصة لهذا المستخدم”, because no app code ever writes parent_accounts —
-- the only writer is rafiq.handle_new_user(), called from the trigger on auth.users
-- (0010_accounts_identity.sql:213-263). The staging schema had been built outside these
-- files, so the trigger was recorded as applied by 0010 but never actually verified, and
-- the older parent_accounts rows carry auth_user_id = null. Nothing repaired that.
--
-- Rules kept from the P0 plan:
-- * A pre-existing row is never adopted by matching its e-mail (decision 2). A collision is
--   reported by rafiq.signup_health and left alone; only an identity that has no row at all
--   gets one, and that row belongs to the same auth user from the start.
-- * No row is created in rafiq.profiles for a platform user, so the Super Admin panel stays
--   isolated (decision 6). The health view skips the profiles rows for the same reason.
-- * The sign-in flow, the invite gateway and the reset codes are untouched.

-- ---------------------------------------------------------------------------
-- 1. handle_new_user: role from metadata with a safe fallback, no wrong row on a missing role
-- ---------------------------------------------------------------------------
create or replace function rafiq.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = rafiq, public
as $$
declare
  -- Hosted Supabase puts the sign-up payload in raw_user_meta_data; raw_app_meta_data is
  -- trusted-only, so it is read second and never overrides a client-supplied role.
  v_role text := lower(trim(coalesce(
    new.raw_user_meta_data ->> 'rafiq_role',
    new.raw_app_meta_data ->> 'rafiq_role',
    '')));
  v_name text := nullif(trim(coalesce(new.raw_user_meta_data ->> 'full_name', '')), '');
  v_email text := lower(trim(coalesce(new.email, '')));
begin
  if v_email = '' then
    return new;
  end if;

  -- A missing or unknown role never creates a row: a wrong row is worse than none, and
  -- rafiq.signup_health lists such an account for the operator. Students are created by the
  -- account gateway in supabase/functions/student-invite, never here.
  if v_role not in ('parent', 'teacher') then
    return new;
  end if;

  -- A pre-existing row is never linked automatically (decision 2). Refusing the insert keeps
  -- the sign-up atomic: without a row the auth user would be stranded on the no-account screen.
  if v_role = 'parent' and exists (
    select 1 from rafiq.parent_accounts p where lower(p.email) = v_email
  ) then
    raise exception 'rafiq_email_in_use'
      using errcode = 'unique_violation',
            hint = 'Link the existing parent row from the Super Admin panel.';
  end if;

  if v_role = 'teacher' and exists (
    select 1 from rafiq.teacher_accounts t where lower(t.email) = v_email
  ) then
    raise exception 'rafiq_email_in_use'
      using errcode = 'unique_violation',
            hint = 'Link the existing teacher row from the Super Admin panel.';
  end if;

  -- The conflict target is the exact e-mail unique constraint. lower(email) has no unique
  -- index on purpose: 0011 anticipates rows that differ only by case, so creating one here
  -- could fail on live data. The guard therefore only absorbs a concurrent duplicate rather
  -- than aborting an otherwise valid sign-up; signup_health reports the rare stranded case.
  if v_role = 'teacher' then
    -- Teacher: always pending, never active and never with admin rights.
    insert into rafiq.teacher_accounts (auth_user_id, full_name, email, status)
    values (new.id, coalesce(v_name, split_part(v_email, '@', 1)), v_email, 'pending')
    on conflict (email) do nothing;
  else
    insert into rafiq.parent_accounts (auth_user_id, full_name, email, status)
    values (new.id, coalesce(v_name, split_part(v_email, '@', 1)), v_email, 'active')
    on conflict (email) do nothing;
  end if;

  return new;
end;
$$;

revoke all on function rafiq.handle_new_user() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. The trigger itself: create it when missing, fail loudly when that is not allowed
-- ---------------------------------------------------------------------------
-- A marker of its own, not rafiq.backfill_reports: rafiq.backfill_report() serves the latest
-- 0011 report to the admin checks, and a second row there would shadow it.
create table if not exists rafiq.signup_provisioning_state (
  migration text primary key,
  trigger_present_before boolean not null,
  trigger_created boolean not null,
  ran_at timestamptz not null default now()
);

revoke all on rafiq.signup_provisioning_state from public, anon, authenticated;

do $$
declare
  v_enabled text;
  v_function regprocedure;
  v_created boolean := false;
begin
  select t.tgenabled::text, t.tgfoid
    into v_enabled, v_function
  from pg_trigger t
  join pg_class c on c.oid = t.tgrelid
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'auth'
    and c.relname = 'users'
    and t.tgname = 'on_auth_user_created';

  begin
    if v_enabled is null then
      execute 'create trigger on_auth_user_created'
             ' after insert on auth.users'
             ' for each row execute function rafiq.handle_new_user()';
      v_created := true;
    elsif v_function is distinct from 'rafiq.handle_new_user()'::regprocedure then
      -- A trigger on the same name that calls something else is replaced, not trusted.
      execute 'drop trigger on_auth_user_created on auth.users';
      execute 'create trigger on_auth_user_created'
             ' after insert on auth.users'
             ' for each row execute function rafiq.handle_new_user()';
      v_created := true;
    elsif v_enabled = 'D' then
      execute 'alter table auth.users enable trigger on_auth_user_created';
    end if;
  exception
    when insufficient_privilege then
      raise exception '0018: cannot install on_auth_user_created on auth.users (%)', sqlerrm
        using hint = 'Apply 0018 with a role allowed to create triggers on auth.users, '
                     'for example postgres in the Supabase SQL editor.';
  end;

  -- One marker row per migration, so a rollback can tell whether 0018 created the trigger.
  insert into rafiq.signup_provisioning_state as s
    (migration, trigger_present_before, trigger_created, ran_at)
  values ('0018_signup_provisioning', v_enabled is not null, v_created, now())
  on conflict (migration) do update
    set trigger_created = s.trigger_created or excluded.trigger_created,
        ran_at = excluded.ran_at;
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. Repair the accounts created while the trigger was not running — no re-registration
-- ---------------------------------------------------------------------------
create table if not exists rafiq.signup_repairs (
  id uuid primary key default gen_random_uuid(),
  migration text not null default '0018_signup_provisioning',
  auth_user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('parent', 'teacher')),
  account_id uuid not null,
  email text,
  created_at timestamptz not null default now()
);

-- One repair per identity: re-running the backfill cannot add a second row for a user.
create unique index if not exists signup_repairs_identity_key
  on rafiq.signup_repairs (auth_user_id, role);

revoke all on rafiq.signup_repairs from public, anon, authenticated;

create or replace function rafiq.provision_missing_accounts()
returns jsonb
language plpgsql
security definer
set search_path = rafiq, public
as $$
declare
  v_parents int := 0;
  v_teachers int := 0;
begin
  with candidates as (
    select u.id as user_id,
           lower(trim(coalesce(
             u.raw_user_meta_data ->> 'rafiq_role',
             u.raw_app_meta_data ->> 'rafiq_role',
             ''))) as role,
           lower(trim(u.email)) as email,
           nullif(trim(coalesce(u.raw_user_meta_data ->> 'full_name', '')), '') as full_name
    from auth.users u
    where u.email is not null
      and u.email_confirmed_at is not null
      and u.deleted_at is null
  ), eligible as (
    select c.*
    from candidates c
    where c.role in ('parent', 'teacher')
      -- An identity that already owns a platform row of any kind is left alone.
      and not exists (select 1 from rafiq.parent_accounts  p where p.auth_user_id = c.user_id)
      and not exists (select 1 from rafiq.teacher_accounts t where t.auth_user_id = c.user_id)
      and not exists (select 1 from rafiq.student_accounts s where s.auth_user_id = c.user_id)
      -- A row that carries the same address is never adopted, linked or duplicated: it may
      -- belong to somebody else. rafiq.signup_health reports it as email_conflict instead.
      and not exists (select 1 from rafiq.parent_accounts  p where lower(p.email) = c.email)
      and not exists (select 1 from rafiq.teacher_accounts t where lower(t.email) = c.email)
      -- A Super Admin account is a rafiq.profiles row by design (decision 6): it never needs
      -- — and must never get — a platform account.
      and not exists (select 1 from rafiq.profiles pr where pr.id = c.user_id)
      -- Two auth users with one address are ambiguous: neither gets a row.
      and (select count(*) from candidates c2
            where c2.role = c.role and c2.email = c.email) = 1
  ), inserted_parents as (
    insert into rafiq.parent_accounts (auth_user_id, full_name, email, status)
    select e.user_id, coalesce(e.full_name, split_part(e.email, '@', 1)), e.email, 'active'
    from eligible e
    where e.role = 'parent'
    on conflict (email) do nothing
    returning id, auth_user_id, email
  ), inserted_teachers as (
    insert into rafiq.teacher_accounts (auth_user_id, full_name, email, status)
    select e.user_id, coalesce(e.full_name, split_part(e.email, '@', 1)), e.email, 'pending'
    from eligible e
    where e.role = 'teacher'
    on conflict (email) do nothing
    returning id, auth_user_id, email
  ), logged as (
    insert into rafiq.signup_repairs (auth_user_id, role, account_id, email)
    select p.auth_user_id, 'parent', p.id, p.email from inserted_parents p
    union all
    select t.auth_user_id, 'teacher', t.id, t.email from inserted_teachers t
    on conflict (auth_user_id, role) do nothing
    returning role
  )
  select count(*) filter (where l.role = 'parent'),
         count(*) filter (where l.role = 'teacher')
    into v_parents, v_teachers
  from logged l;

  return jsonb_build_object(
    'parents_created', v_parents,
    'teachers_created', v_teachers,
    'ran_at', now()
  );
end;
$$;

revoke all on function rafiq.provision_missing_accounts() from public, anon, authenticated;
grant execute on function rafiq.provision_missing_accounts() to service_role;

-- Runs once here so the account that hit the bug is usable without signing up again.
select rafiq.provision_missing_accounts();

-- ---------------------------------------------------------------------------
-- 4. signup_health: every confirmed auth user that still has no platform account
-- ---------------------------------------------------------------------------
create or replace view rafiq.signup_health as
select u.id as auth_user_id,
       lower(u.email) as email,
       u.email_confirmed_at,
       u.created_at,
       nullif(lower(trim(coalesce(
         u.raw_user_meta_data ->> 'rafiq_role',
         u.raw_app_meta_data ->> 'rafiq_role',
         ''))), '') as declared_role,
       case
         when exists (select 1 from rafiq.parent_accounts  p where p.auth_user_id = u.id) then 'parent'
         when exists (select 1 from rafiq.teacher_accounts t where t.auth_user_id = u.id) then 'teacher'
         when exists (select 1 from rafiq.student_accounts s where s.auth_user_id = u.id) then 'student'
       end as linked_role,
       case
         when exists (select 1 from rafiq.parent_accounts  p where p.auth_user_id = u.id)
           or exists (select 1 from rafiq.teacher_accounts t where t.auth_user_id = u.id)
           or exists (select 1 from rafiq.student_accounts s where s.auth_user_id = u.id) then 'linked'
         when exists (select 1 from rafiq.parent_accounts  p where lower(p.email) = lower(u.email))
           or exists (select 1 from rafiq.teacher_accounts t where lower(t.email) = lower(u.email)) then 'email_conflict'
         else 'missing_account'
       end as state
from auth.users u
where u.email is not null
  and u.email_confirmed_at is not null
  and u.deleted_at is null
  -- The Super Admin account is a rafiq.profiles row by design (decision 6), never a
  -- platform account, so it is not a sign-up gap.
  and not exists (select 1 from rafiq.profiles pr where pr.id = u.id);

revoke all on rafiq.signup_health from public, anon, authenticated;
grant select on rafiq.signup_health to service_role;
