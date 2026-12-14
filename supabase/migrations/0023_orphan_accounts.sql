-- Rafiq · 0023: orphan auth accounts — a self-service claim, and the admin rescue tool.
--
-- A person can hold an auth.users row and still own no platform row: the sign-up trigger
-- (0018) only provisions identities that are confirmed and declare a parent/teacher role,
-- and every student sign-up path goes through a parent. Until now such a user signed in and
-- stopped at “لا يوجد حساب منصة لهذا المستخدم” with no way out but a manual SQL insert.
--
-- This file gives that state two exits, both server-side:
--   * rafiq.claim_platform_account() — the signed-in user picks a role and links himself.
--   * rafiq.admin_orphan_accounts() + rafiq.admin_link_orphan_account() — a Super Admin
--     sees the orphans and links one in a single call.
-- Neither path adopts a row by address (decision 2 in 0018): an account that already carries
-- the e-mail is reported as email_conflict, never linked, overwritten or duplicated.
--
-- A teacher linked by himself stays 'pending' (the same state the sign-up trigger writes);
-- a teacher linked by a Super Admin is 'active', because that admin is the review.

-- ---------------------------------------------------------------------------
-- 1. Audit trail for every link, admin or self
-- ---------------------------------------------------------------------------
create table if not exists rafiq.orphan_links (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('parent', 'student', 'teacher')),
  account_id uuid not null,
  email text,
  source text not null default 'admin' check (source in ('admin', 'self')),
  linked_by uuid,
  created_at timestamptz not null default now()
);

create index if not exists orphan_links_user_idx
  on rafiq.orphan_links (auth_user_id, created_at desc);

revoke all on rafiq.orphan_links from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. Shared helpers
-- ---------------------------------------------------------------------------
-- The platform row this auth user already owns, if any.
create or replace function rafiq.orphan_linked_role(p_auth_user_id uuid)
returns text
language sql
stable
security definer
set search_path = rafiq, public
as $$
  select case
    when exists (select 1 from rafiq.parent_accounts  p where p.auth_user_id = p_auth_user_id) then 'parent'
    when exists (select 1 from rafiq.teacher_accounts t where t.auth_user_id = p_auth_user_id) then 'teacher'
    when exists (select 1 from rafiq.student_accounts s where s.auth_user_id = p_auth_user_id) then 'student'
  end;
$$;

revoke all on function rafiq.orphan_linked_role(uuid) from public, anon, authenticated;

-- An address already carried by a parent or teacher row that is not this identity.
create or replace function rafiq.orphan_email_taken(p_email text, p_auth_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = rafiq, public
as $$
  select exists (
    select 1 from rafiq.parent_accounts p
    where lower(p.email) = lower(p_email) and p.auth_user_id is distinct from p_auth_user_id
  ) or exists (
    select 1 from rafiq.teacher_accounts t
    where lower(t.email) = lower(p_email) and t.auth_user_id is distinct from p_auth_user_id
  );
$$;

revoke all on function rafiq.orphan_email_taken(text, uuid) from public, anon, authenticated;

-- One standing code for a student row, retried a few times so a collision cannot fail a link.
create or replace function rafiq.orphan_invite_code()
returns text
language plpgsql
volatile
security definer
set search_path = rafiq, public
as $$
declare
  v_code text;
  v_try int := 0;
begin
  loop
    v_try := v_try + 1;
    v_code := rafiq.random_code(8);
    exit when not exists (select 1 from rafiq.student_accounts s where s.invite_code = v_code);
    if v_try >= 10 then
      return null;
    end if;
  end loop;
  return v_code;
end;
$$;

revoke all on function rafiq.orphan_invite_code() from public, anon, authenticated;

-- The one place a new platform row is written from a claimed identity.
create or replace function rafiq.orphan_insert_account(
  p_auth_user_id uuid,
  p_role text,
  p_name text,
  p_email text,
  p_level_id uuid,
  p_parent_id uuid,
  p_status text
)
returns uuid
language plpgsql
volatile
security definer
set search_path = rafiq, public
as $$
declare
  v_id uuid;
  v_code text;
begin
  if p_role = 'parent' then
    insert into rafiq.parent_accounts (auth_user_id, full_name, email, status)
    values (p_auth_user_id, p_name, p_email, p_status)
    on conflict (email) do nothing
    returning id into v_id;
  elsif p_role = 'teacher' then
    insert into rafiq.teacher_accounts (auth_user_id, full_name, email, status)
    values (p_auth_user_id, p_name, p_email, p_status)
    on conflict (email) do nothing
    returning id into v_id;
  else
    v_code := rafiq.orphan_invite_code();
    if v_code is null then
      return null;
    end if;
    insert into rafiq.student_accounts (auth_user_id, parent_id, full_name, level_id, invite_code, status)
    values (p_auth_user_id, p_parent_id, p_name, p_level_id, v_code, p_status)
    returning id into v_id;
  end if;

  return v_id;
exception
  when unique_violation then
    -- A second link for the same identity raced this one; the first row stands.
    return null;
end;
$$;

revoke all on function rafiq.orphan_insert_account(uuid, text, text, text, uuid, uuid, text)
  from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. Super Admin: list the identities that still have no platform row
-- ---------------------------------------------------------------------------
create or replace function rafiq.admin_orphan_accounts()
returns table (
  auth_user_id uuid,
  email text,
  full_name text,
  declared_role text,
  state text,
  created_at timestamptz,
  last_sign_in_at timestamptz
)
language plpgsql
stable
security definer
set search_path = rafiq, public
as $$
begin
  if not rafiq.is_super_admin() then
    raise exception 'not_authorized';
  end if;

  return query
    select u.id,
           lower(u.email),
           nullif(trim(coalesce(u.raw_user_meta_data ->> 'full_name', '')), ''),
           nullif(lower(trim(coalesce(
             u.raw_user_meta_data ->> 'rafiq_role',
             u.raw_app_meta_data ->> 'rafiq_role',
             ''))), ''),
           case
             when rafiq.orphan_email_taken(u.email, u.id) then 'email_conflict'
             else 'missing_account'
           end,
           u.created_at,
           u.last_sign_in_at
    from auth.users u
    where u.email is not null
      and u.email_confirmed_at is not null
      and u.deleted_at is null
      -- A Super Admin is a rafiq.profiles row by design (decision 6), never a platform account.
      and not exists (select 1 from rafiq.profiles pr where pr.id = u.id)
      and rafiq.orphan_linked_role(u.id) is null
    order by u.created_at desc;
end;
$$;

revoke all on function rafiq.admin_orphan_accounts() from public, anon;
grant execute on function rafiq.admin_orphan_accounts() to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Super Admin: link one identity to a platform role in one call
-- ---------------------------------------------------------------------------
create or replace function rafiq.admin_link_orphan_account(
  p_auth_user_id uuid,
  p_role text,
  p_full_name text default null,
  p_level_id uuid default null,
  p_parent_id uuid default null
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = rafiq, public
as $$
declare
  v_uid uuid := auth.uid();
  v_role text := lower(trim(coalesce(p_role, '')));
  v_email text;
  v_meta_name text;
  v_name text;
  v_id uuid;
begin
  if not rafiq.is_super_admin() then
    raise exception 'not_authorized';
  end if;

  if p_auth_user_id is null then
    return jsonb_build_object('ok', false, 'error', 'user_not_found');
  end if;

  if v_role not in ('parent', 'teacher', 'student') then
    return jsonb_build_object('ok', false, 'error', 'invalid_role');
  end if;

  select lower(trim(u.email)),
         nullif(trim(coalesce(u.raw_user_meta_data ->> 'full_name', '')), '')
    into v_email, v_meta_name
  from auth.users u
  where u.id = p_auth_user_id
    and u.email is not null
    and u.email_confirmed_at is not null
    and u.deleted_at is null;

  if v_email is null then
    return jsonb_build_object('ok', false, 'error', 'user_not_found');
  end if;

  if rafiq.orphan_linked_role(p_auth_user_id) is not null then
    return jsonb_build_object('ok', false, 'error', 'already_linked');
  end if;

  if v_role in ('parent', 'teacher') and rafiq.orphan_email_taken(v_email, p_auth_user_id) then
    return jsonb_build_object('ok', false, 'error', 'email_conflict');
  end if;

  if v_role = 'student' then
    if p_level_id is null
       or not exists (select 1 from rafiq.child_level_options() l where l.id = p_level_id) then
      return jsonb_build_object('ok', false, 'error', 'invalid_level');
    end if;
    if p_parent_id is not null
       and not exists (select 1 from rafiq.parent_accounts p where p.id = p_parent_id) then
      return jsonb_build_object('ok', false, 'error', 'parent_not_found');
    end if;
  end if;

  v_name := coalesce(
    nullif(trim(coalesce(p_full_name, '')), ''),
    v_meta_name,
    split_part(v_email, '@', 1)
  );

  v_id := rafiq.orphan_insert_account(
    p_auth_user_id, v_role, v_name, v_email, p_level_id, p_parent_id, 'active'
  );

  if v_id is null then
    return jsonb_build_object('ok', false, 'error', 'email_conflict');
  end if;

  insert into rafiq.orphan_links (auth_user_id, role, account_id, email, source, linked_by)
  values (p_auth_user_id, v_role, v_id, v_email, 'admin', v_uid);

  return jsonb_build_object('ok', true, 'role', v_role, 'account_id', v_id, 'name', v_name);
end;
$$;

revoke all on function rafiq.admin_link_orphan_account(uuid, text, text, uuid, uuid) from public, anon;
grant execute on function rafiq.admin_link_orphan_account(uuid, text, text, uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 5. The signed-in user: pick a role and claim the account himself
-- ---------------------------------------------------------------------------
create or replace function rafiq.claim_platform_account(
  p_role text,
  p_full_name text,
  p_level_id uuid default null
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = rafiq, public
as $$
declare
  v_uid uuid := auth.uid();
  v_role text := lower(trim(coalesce(p_role, '')));
  v_email text;
  v_confirmed timestamptz;
  v_meta_name text;
  v_name text;
  v_id uuid;
  v_status text;
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'not_signed_in');
  end if;

  if v_role not in ('parent', 'teacher', 'student') then
    return jsonb_build_object('ok', false, 'error', 'invalid_role');
  end if;

  select lower(trim(u.email)),
         u.email_confirmed_at,
         nullif(trim(coalesce(u.raw_user_meta_data ->> 'full_name', '')), '')
    into v_email, v_confirmed, v_meta_name
  from auth.users u
  where u.id = v_uid and u.deleted_at is null;

  if v_email is null then
    return jsonb_build_object('ok', false, 'error', 'user_not_found');
  end if;

  if v_confirmed is null then
    return jsonb_build_object('ok', false, 'error', 'email_not_confirmed');
  end if;

  if rafiq.orphan_linked_role(v_uid) is not null then
    return jsonb_build_object('ok', false, 'error', 'already_linked');
  end if;

  if rafiq.orphan_email_taken(v_email, v_uid) then
    return jsonb_build_object('ok', false, 'error', 'email_conflict');
  end if;

  v_name := coalesce(nullif(trim(coalesce(p_full_name, '')), ''), v_meta_name);
  if v_name is null or length(v_name) < 2 then
    return jsonb_build_object('ok', false, 'error', 'invalid_name');
  end if;

  if v_role = 'student' then
    if p_level_id is null
       or not exists (select 1 from rafiq.child_level_options() l where l.id = p_level_id) then
      return jsonb_build_object('ok', false, 'error', 'invalid_level');
    end if;
    v_status := 'active';
  elsif v_role = 'teacher' then
    -- The sign-up trigger parks a teacher at 'pending' until an admin reviews the account.
    v_status := 'pending';
  else
    v_status := 'active';
  end if;

  v_id := rafiq.orphan_insert_account(v_uid, v_role, v_name, v_email, p_level_id, null, v_status);

  if v_id is null then
    return jsonb_build_object('ok', false, 'error', 'already_linked');
  end if;

  insert into rafiq.orphan_links (auth_user_id, role, account_id, email, source, linked_by)
  values (v_uid, v_role, v_id, v_email, 'self', v_uid);

  return jsonb_build_object('ok', true, 'role', v_role, 'account_id', v_id, 'status', v_status);
end;
$$;

revoke all on function rafiq.claim_platform_account(text, text, uuid) from public, anon;
grant execute on function rafiq.claim_platform_account(text, text, uuid) to authenticated;
