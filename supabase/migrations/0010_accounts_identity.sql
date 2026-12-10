-- Rafiq · P0: real accounts and identity for the parent, student and teacher platforms.
--
-- Written and reviewed only. Do NOT apply to the live project until the web build and a
-- matching APK are published (decision 3 of the P0 plan) and the staging project passes
-- supabase/tests/p0_accounts.sql.
--
-- Design notes
-- * This file never writes auth.users and never stores a password. Student accounts are
--   created by the Edge Function in supabase/functions/student-invite through the Supabase
--   Auth Admin API; the browser never holds service_role. Redemption is a three-step
--   protocol (claim → commit → release) so a single-use code cannot be spent twice and a
--   failed attempt leaves no orphan account.
-- * Every function below is SECURITY DEFINER with a fixed search_path. EXECUTE is revoked
--   from public/anon on every function this file creates: the parent-facing ones go to
--   authenticated, the gateway ones to service_role only.
-- * No row is ever created in rafiq.profiles for a platform user, so the Super Admin panel
--   stays isolated (decision 6).
-- * Preexisting rows are never linked to a new auth user by e-mail here; that is the job of
--   the reviewed backfill in 0011 (decision 2). Sign-in e-mail that already has a platform
--   row but no auth user is refused at sign-up instead of leaving a stranded account.
-- * The legacy anon grants on check_platform_account / children_for_parent /
--   notifications_for are untouched by this file and stay on the open-risk list (decision 5).

-- ---------------------------------------------------------------------------
-- 1. Identity columns
-- ---------------------------------------------------------------------------
alter table rafiq.student_accounts
  add column if not exists auth_user_id uuid references auth.users(id) on delete set null;
alter table rafiq.student_accounts
  add column if not exists login_alias text;

create unique index if not exists parent_accounts_auth_user_key
  on rafiq.parent_accounts (auth_user_id) where auth_user_id is not null;
create unique index if not exists teacher_accounts_auth_user_key
  on rafiq.teacher_accounts (auth_user_id) where auth_user_id is not null;
create unique index if not exists student_accounts_auth_user_key
  on rafiq.student_accounts (auth_user_id) where auth_user_id is not null;
create unique index if not exists student_accounts_login_alias_key
  on rafiq.student_accounts (lower(login_alias)) where login_alias is not null;

-- ---------------------------------------------------------------------------
-- 2. Invites and reset codes
-- ---------------------------------------------------------------------------
create table if not exists rafiq.student_invites (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  student_id uuid not null references rafiq.student_accounts(id) on delete cascade,
  issued_by uuid references rafiq.parent_accounts(id) on delete set null,
  expires_at timestamptz not null,
  used_at timestamptz,
  used_by uuid references auth.users(id) on delete set null,
  attempts int not null default 0,
  locked_until timestamptz,
  claim_token uuid,
  claim_alias text,
  claimed_at timestamptz,
  created_at timestamptz not null default now()
);

alter table rafiq.student_invites add column if not exists claim_token uuid;
alter table rafiq.student_invites add column if not exists claim_alias text;
alter table rafiq.student_invites add column if not exists claimed_at timestamptz;

create index if not exists student_invites_student_idx
  on rafiq.student_invites(student_id, created_at desc);

create unique index if not exists student_invites_claim_token_key
  on rafiq.student_invites(claim_token) where claim_token is not null;

create table if not exists rafiq.student_resets (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  student_id uuid not null references rafiq.student_accounts(id) on delete cascade,
  issued_by uuid references rafiq.parent_accounts(id) on delete set null,
  expires_at timestamptz not null,
  used_at timestamptz,
  attempts int not null default 0,
  claim_token uuid,
  claimed_at timestamptz,
  created_at timestamptz not null default now()
);

alter table rafiq.student_resets add column if not exists claim_token uuid;
alter table rafiq.student_resets add column if not exists claimed_at timestamptz;

create unique index if not exists student_resets_claim_token_key
  on rafiq.student_resets(claim_token) where claim_token is not null;

-- Per-caller budget for the account gateway, so a guessed code cannot be tried at will.
-- The Edge Function passes one bucket per action and caller address.
create table if not exists rafiq.auth_rate_limits (
  bucket text primary key,
  window_started timestamptz not null default now(),
  hits int not null default 0
);

create index if not exists auth_rate_limits_window_idx
  on rafiq.auth_rate_limits(window_started);

revoke all on rafiq.student_invites from anon, authenticated;
revoke all on rafiq.student_resets from anon, authenticated;
revoke all on rafiq.auth_rate_limits from anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. Internal helpers
-- ---------------------------------------------------------------------------
-- 8 characters from a 32-symbol alphabet without look-alikes (I, O, 0, 1 are absent).
-- The source of randomness is gen_random_uuid(): no extension is required, so this file has
-- no pgcrypto dependency and no reason to hold a password or a hash.
create or replace function rafiq.random_code(p_len int default 8)
returns text
language plpgsql
volatile
security definer
set search_path = rafiq, public
as $$
declare
  v_alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_len int := least(greatest(coalesce(p_len, 8), 1), 48);
  v_bytes bytea := decode(
    replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''),
    'hex'
  );
  v_out text := '';
  v_i int;
begin
  for v_i in 0 .. v_len - 1 loop
    v_out := v_out || substr(v_alphabet, (get_byte(v_bytes, v_i % 32) % 32) + 1, 1);
  end loop;
  return v_out;
end;
$$;

create or replace function rafiq.normalize_code(p_code text)
returns text
language sql
immutable
as $$
  select upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
$$;

create or replace function rafiq.normalize_alias(p_alias text)
returns text
language sql
immutable
as $$
  select lower(trim(coalesce(p_alias, '')));
$$;

create or replace function rafiq.valid_alias(p_alias text)
returns boolean
language sql
immutable
as $$
  select rafiq.normalize_alias(p_alias) ~ '^[a-z0-9][a-z0-9._]{2,19}$';
$$;

-- The only address shape a student account can have. The Edge Function builds the same
-- string when it calls the Admin API, and commit re-checks it against auth.users.
create or replace function rafiq.student_email(p_alias text)
returns text
language sql
immutable
as $$
  select rafiq.normalize_alias(p_alias) || '@students.rafiq.app';
$$;

create or replace function rafiq.reserved_alias(p_alias text)
returns boolean
language sql
immutable
as $$
  select rafiq.normalize_alias(p_alias) = any (array[
    'admin', 'administrator', 'rafiq', 'support', 'help', 'root', 'system', 'moderator',
    'owner', 'manager', 'security', 'api', 'www', 'mail', 'teacher', 'parent', 'student'
  ]::text[]);
$$;

-- Fixed-window budget per bucket. Returns false when the caller is over its limit. The
-- gateway passes one bucket per action and caller address, so one client cannot guess codes.
create or replace function rafiq.rate_limit_hit(p_bucket text, p_limit int, p_window interval)
returns boolean
language plpgsql
volatile
security definer
set search_path = rafiq, public
as $$
declare
  v_hits int;
begin
  if coalesce(p_bucket, '') = '' or p_limit is null or p_limit < 1 or p_window is null then
    return false;
  end if;

  delete from rafiq.auth_rate_limits
   where window_started < now() - interval '1 day'
     and bucket <> p_bucket;

  insert into rafiq.auth_rate_limits as l (bucket, window_started, hits)
  values (p_bucket, now(), 1)
  on conflict (bucket) do update
     set hits = case when l.window_started < now() - p_window then 1 else l.hits + 1 end,
         window_started = case when l.window_started < now() - p_window then now() else l.window_started end
  returning l.hits into v_hits;

  return v_hits <= p_limit;
end;
$$;

-- ---------------------------------------------------------------------------
-- 4. Sign-up trigger: parent and teacher rows only, never a profile row
-- ---------------------------------------------------------------------------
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

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function rafiq.handle_new_user();

revoke all on function rafiq.handle_new_user() from public, anon, authenticated;
revoke all on function rafiq.random_code(int) from public, anon, authenticated;
revoke all on function rafiq.student_email(text) from public, anon, authenticated;
revoke all on function rafiq.rate_limit_hit(text, int, interval) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 5. Session-scoped readers
-- ---------------------------------------------------------------------------
create or replace function rafiq.my_account()
returns table (
  role text,
  id uuid,
  name text,
  status text,
  email text,
  alias text
)
language plpgsql
stable
security definer
set search_path = rafiq, public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    return;
  end if;

  return query
    select a.role, a.id, a.name, a.status, a.email, a.alias
    from (
      select 'parent'::text as role, p.id, p.full_name as name, p.status, p.email, null::text as alias, 0 as ord
      from rafiq.parent_accounts p
      where p.auth_user_id = v_uid
      union all
      select 'teacher'::text, t.id, t.full_name, t.status, t.email, null::text, 1
      from rafiq.teacher_accounts t
      where t.auth_user_id = v_uid
      union all
      select 'student'::text, s.id, s.full_name, s.status,
             s.login_alias || '@students.rafiq.app', s.login_alias, 2
      from rafiq.student_accounts s
      where s.auth_user_id = v_uid
    ) a
    order by a.ord
    limit 1;
end;
$$;

create or replace function rafiq.my_children()
returns table (
  id uuid,
  full_name text,
  status text,
  points int,
  level_id uuid,
  level_name text,
  linked_at timestamptz,
  last_active_at timestamptz,
  login_alias text,
  has_login boolean
)
language plpgsql
stable
security definer
set search_path = rafiq, public
as $$
declare
  v_parent uuid;
begin
  select p.id into v_parent
  from rafiq.parent_accounts p
  where p.auth_user_id = auth.uid()
  limit 1;

  if v_parent is null then
    return;
  end if;

  return query
    select s.id, s.full_name, s.status, s.points, s.level_id,
           l.name, s.linked_at, s.last_active_at, s.login_alias,
           (s.auth_user_id is not null)
    from rafiq.student_accounts s
    left join rafiq.levels l on l.id = s.level_id
    where s.parent_id = v_parent
    order by s.created_at;
end;
$$;

create or replace function rafiq.my_notifications()
returns table (id uuid, title text, body text, sent_at timestamptz, audience text)
language plpgsql
stable
security definer
set search_path = rafiq, public
as $$
declare
  v_uid uuid := auth.uid();
  v_role text;
begin
  if v_uid is null then
    return;
  end if;

  select case
           when exists (select 1 from rafiq.parent_accounts p where p.auth_user_id = v_uid) then 'parents'
           when exists (select 1 from rafiq.teacher_accounts t where t.auth_user_id = v_uid) then 'teachers'
           when exists (select 1 from rafiq.student_accounts s where s.auth_user_id = v_uid) then 'students'
         end
    into v_role;

  if v_role is null then
    return;
  end if;

  return query
    select n.id, n.title, n.body, n.sent_at, n.audience
    from rafiq.notifications n
    where n.status = 'sent'
      and (n.audience = 'all' or n.audience = v_role)
    order by n.sent_at desc
    limit 30;
end;
$$;

-- ---------------------------------------------------------------------------
-- 6. Parent actions
-- ---------------------------------------------------------------------------
create or replace function rafiq.require_parent()
returns uuid
language plpgsql
stable
security definer
set search_path = rafiq, public
as $$
declare
  v_parent uuid;
  v_status text;
begin
  select p.id, p.status into v_parent, v_status
  from rafiq.parent_accounts p
  where p.auth_user_id = auth.uid()
  limit 1;

  if v_parent is null then
    raise exception 'not_a_parent';
  end if;
  if v_status <> 'active' then
    raise exception 'parent_suspended';
  end if;
  return v_parent;
end;
$$;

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

create or replace function rafiq.issue_student_invite(p_student_id uuid)
returns text
language plpgsql
security definer
set search_path = rafiq, public
as $$
declare
  v_parent uuid := rafiq.require_parent();
  v_code text;
  v_try int := 0;
begin
  if not exists (
    select 1 from rafiq.student_accounts
    where id = p_student_id and parent_id = v_parent
  ) then
    raise exception 'not_your_child';
  end if;

  if exists (select 1 from rafiq.student_accounts where id = p_student_id and auth_user_id is not null) then
    raise exception 'child_already_linked';
  end if;

  -- One live code per child: older unused codes stop working immediately.
  update rafiq.student_invites
     set expires_at = least(expires_at, now())
   where student_id = p_student_id and used_at is null;

  loop
    v_try := v_try + 1;
    v_code := rafiq.random_code(8);
    exit when not exists (select 1 from rafiq.student_invites where code = v_code);
    if v_try >= 10 then
      raise exception 'code_generation_failed';
    end if;
  end loop;

  insert into rafiq.student_invites (code, student_id, issued_by, expires_at)
  values (v_code, p_student_id, v_parent, now() + interval '24 hours');

  return v_code;
end;
$$;

create or replace function rafiq.issue_student_reset(p_student_id uuid)
returns text
language plpgsql
security definer
set search_path = rafiq, public
as $$
declare
  v_parent uuid := rafiq.require_parent();
  v_code text;
  v_try int := 0;
begin
  if not exists (
    select 1 from rafiq.student_accounts
    where id = p_student_id and parent_id = v_parent and auth_user_id is not null
  ) then
    raise exception 'child_has_no_login';
  end if;

  update rafiq.student_resets
     set used_at = coalesce(used_at, now())
   where student_id = p_student_id and used_at is null;

  loop
    v_try := v_try + 1;
    v_code := rafiq.random_code(10);
    exit when not exists (select 1 from rafiq.student_resets where code = v_code);
    if v_try >= 10 then
      raise exception 'code_generation_failed';
    end if;
  end loop;

  insert into rafiq.student_resets (code, student_id, issued_by, expires_at)
  values (v_code, p_student_id, v_parent, now() + interval '30 minutes');

  return v_code;
end;
$$;

-- ---------------------------------------------------------------------------
-- 7. Account gateway: student accounts are created by the Edge Function
--    supabase/functions/student-invite through the Supabase Auth Admin API.
--    Nothing here writes auth.users and nothing here stores a password.
--
--    Redemption is a three-step protocol, each step its own transaction, so a single-use
--    code cannot be spent twice and a crash cannot leave an orphan account:
--      claim   → validate the code and reserve it for 2 minutes under a claim token
--      commit  → link the auth user the gateway just created, burn the code, expire siblings
--      release → drop the reservation and count the failed attempt (lockout after 8)
--    A claim that is never committed expires on its own. When commit fails the gateway
--    deletes the auth user it created and calls release, so nothing is left half linked.
--
--    These functions are service_role only: the browser calls the Edge Function, never them.
--    A wrong code has no row to count against, so guessing is bounded by the per-caller
--    budget in rafiq.auth_rate_limits (rate_limit_hit) and by the 32^8 code space.
-- ---------------------------------------------------------------------------
create or replace function rafiq.student_invite_claim(p_code text, p_alias text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = rafiq, public
as $$
declare
  v_invite rafiq.student_invites;
  v_student rafiq.student_accounts;
  v_alias text := rafiq.normalize_alias(p_alias);
  v_token uuid := gen_random_uuid();
begin
  if not rafiq.valid_alias(v_alias) then
    return jsonb_build_object('ok', false, 'error', 'invalid_alias');
  end if;
  if rafiq.reserved_alias(v_alias) then
    return jsonb_build_object('ok', false, 'error', 'alias_reserved');
  end if;

  select * into v_invite
  from rafiq.student_invites
  where code = rafiq.normalize_code(p_code)
  for update;

  if v_invite.id is null then
    return jsonb_build_object('ok', false, 'error', 'invite_not_found');
  end if;

  -- Every branch below returns instead of raising: the transaction has to commit so the
  -- attempt counter and the lockout survive the failed try.
  if v_invite.locked_until is not null and v_invite.locked_until > now() then
    return jsonb_build_object('ok', false, 'error', 'invite_locked');
  end if;
  if v_invite.used_at is not null then
    return jsonb_build_object('ok', false, 'error', 'invite_used');
  end if;
  if v_invite.expires_at <= now() then
    return jsonb_build_object('ok', false, 'error', 'invite_expired');
  end if;
  if v_invite.claimed_at is not null and v_invite.claimed_at > now() - interval '2 minutes' then
    return jsonb_build_object('ok', false, 'error', 'invite_in_progress');
  end if;

  select * into v_student from rafiq.student_accounts where id = v_invite.student_id;
  if v_student.id is null then
    return jsonb_build_object('ok', false, 'error', 'invite_not_found');
  end if;
  if v_student.auth_user_id is not null then
    return jsonb_build_object('ok', false, 'error', 'child_already_linked');
  end if;
  if v_student.status <> 'active' then
    return jsonb_build_object('ok', false, 'error', 'child_suspended');
  end if;
  if exists (select 1 from rafiq.student_accounts s where lower(s.login_alias) = v_alias) then
    return jsonb_build_object('ok', false, 'error', 'alias_taken');
  end if;
  -- Also catches an auth user left behind by a gateway crash before commit.
  if exists (select 1 from auth.users u where lower(u.email) = rafiq.student_email(v_alias)) then
    return jsonb_build_object('ok', false, 'error', 'alias_taken');
  end if;

  update rafiq.student_invites
     set claim_token = v_token,
         claim_alias = v_alias,
         claimed_at = now()
   where id = v_invite.id;

  return jsonb_build_object(
    'ok', true,
    'claim', v_token,
    'student_id', v_invite.student_id,
    'alias', v_alias,
    'email', rafiq.student_email(v_alias)
  );
end;
$$;

create or replace function rafiq.student_invite_commit(p_claim uuid, p_auth_user_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = rafiq, public
as $$
declare
  v_invite rafiq.student_invites;
  v_alias text;
  v_email text;
  v_user_email text;
  v_user_role text;
begin
  if p_claim is null or p_auth_user_id is null then
    return jsonb_build_object('ok', false, 'error', 'invite_not_found');
  end if;

  select * into v_invite
  from rafiq.student_invites
  where claim_token = p_claim
  for update;

  if v_invite.id is null then
    return jsonb_build_object('ok', false, 'error', 'invite_not_found');
  end if;
  if v_invite.used_at is not null then
    return jsonb_build_object('ok', false, 'error', 'invite_used');
  end if;
  if v_invite.expires_at <= now()
     or coalesce(v_invite.claimed_at, now()) <= now() - interval '10 minutes' then
    update rafiq.student_invites
       set claim_token = null, claim_alias = null, claimed_at = null
     where id = v_invite.id;
    return jsonb_build_object('ok', false, 'error', 'invite_expired');
  end if;

  v_alias := rafiq.normalize_alias(v_invite.claim_alias);
  v_email := rafiq.student_email(v_alias);

  -- The auth user has to be the one this claim created: same address, student role.
  select lower(u.email), coalesce(u.raw_user_meta_data ->> 'rafiq_role', '')
    into v_user_email, v_user_role
  from auth.users u
  where u.id = p_auth_user_id;

  if v_user_email is null then
    return jsonb_build_object('ok', false, 'error', 'account_missing');
  end if;
  if v_user_role <> 'student' or v_user_email <> v_email then
    return jsonb_build_object('ok', false, 'error', 'account_mismatch');
  end if;

  if exists (
    select 1 from rafiq.student_accounts s
    where s.id <> v_invite.student_id
      and (s.auth_user_id = p_auth_user_id or lower(s.login_alias) = v_alias)
  ) then
    return jsonb_build_object('ok', false, 'error', 'alias_taken');
  end if;

  update rafiq.student_accounts
     set auth_user_id = p_auth_user_id,
         login_alias = v_alias,
         linked_at = now(),
         updated_at = now()
   where id = v_invite.student_id
     and auth_user_id is null;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'child_already_linked');
  end if;

  update rafiq.student_invites
     set used_at = now(),
         used_by = p_auth_user_id,
         claim_token = null,
         claim_alias = null,
         claimed_at = null
   where id = v_invite.id;

  update rafiq.student_invites
     set expires_at = least(expires_at, now())
   where student_id = v_invite.student_id
     and used_at is null;

  return jsonb_build_object(
    'ok', true,
    'student_id', v_invite.student_id,
    'alias', v_alias,
    'email', v_email
  );
end;
$$;

create or replace function rafiq.student_invite_release(p_claim uuid)
returns boolean
language plpgsql
volatile
security definer
set search_path = rafiq, public
as $$
declare
  v_invite rafiq.student_invites;
begin
  if p_claim is null then
    return false;
  end if;

  select * into v_invite
  from rafiq.student_invites
  where claim_token = p_claim
  for update;

  if v_invite.id is null then
    return false;
  end if;

  update rafiq.student_invites
     set claim_token = null,
         claim_alias = null,
         claimed_at = null,
         attempts = attempts + 1,
         locked_until = case
           when attempts + 1 >= 8 then now() + interval '15 minutes'
           else locked_until
         end
   where id = v_invite.id;

  return true;
end;
$$;

-- Password reset goes through the same gateway: the code is reserved, the Edge Function
-- sets the new password with the Admin API, then the reservation is burned.
create or replace function rafiq.student_reset_claim(p_code text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = rafiq, public
as $$
declare
  v_reset rafiq.student_resets;
  v_student rafiq.student_accounts;
  v_token uuid := gen_random_uuid();
begin
  select * into v_reset
  from rafiq.student_resets
  where code = rafiq.normalize_code(p_code)
  for update;

  if v_reset.id is null then
    return jsonb_build_object('ok', false, 'error', 'reset_not_found');
  end if;
  if v_reset.used_at is not null then
    return jsonb_build_object('ok', false, 'error', 'reset_used');
  end if;
  if v_reset.expires_at <= now() then
    return jsonb_build_object('ok', false, 'error', 'reset_expired');
  end if;
  if v_reset.attempts >= 5 then
    return jsonb_build_object('ok', false, 'error', 'reset_locked');
  end if;
  if v_reset.claimed_at is not null and v_reset.claimed_at > now() - interval '2 minutes' then
    return jsonb_build_object('ok', false, 'error', 'reset_in_progress');
  end if;

  select * into v_student from rafiq.student_accounts where id = v_reset.student_id;
  if v_student.id is null or v_student.auth_user_id is null then
    return jsonb_build_object('ok', false, 'error', 'reset_not_found');
  end if;

  update rafiq.student_resets
     set claim_token = v_token,
         claimed_at = now()
   where id = v_reset.id;

  return jsonb_build_object(
    'ok', true,
    'claim', v_token,
    'auth_user_id', v_student.auth_user_id
  );
end;
$$;

create or replace function rafiq.student_reset_commit(p_claim uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = rafiq, public
as $$
declare
  v_reset rafiq.student_resets;
begin
  if p_claim is null then
    return jsonb_build_object('ok', false, 'error', 'reset_not_found');
  end if;

  select * into v_reset
  from rafiq.student_resets
  where claim_token = p_claim
  for update;

  if v_reset.id is null then
    return jsonb_build_object('ok', false, 'error', 'reset_not_found');
  end if;
  if v_reset.used_at is not null then
    return jsonb_build_object('ok', false, 'error', 'reset_used');
  end if;
  if v_reset.expires_at <= now()
     or coalesce(v_reset.claimed_at, now()) <= now() - interval '10 minutes' then
    update rafiq.student_resets
       set claim_token = null, claimed_at = null
     where id = v_reset.id;
    return jsonb_build_object('ok', false, 'error', 'reset_expired');
  end if;

  update rafiq.student_resets
     set used_at = now(),
         claim_token = null,
         claimed_at = null
   where id = v_reset.id;

  return jsonb_build_object('ok', true);
end;
$$;

create or replace function rafiq.student_reset_release(p_claim uuid)
returns boolean
language plpgsql
volatile
security definer
set search_path = rafiq, public
as $$
declare
  v_reset rafiq.student_resets;
begin
  if p_claim is null then
    return false;
  end if;

  select * into v_reset
  from rafiq.student_resets
  where claim_token = p_claim
  for update;

  if v_reset.id is null then
    return false;
  end if;

  update rafiq.student_resets
     set claim_token = null,
         claimed_at = null,
         attempts = attempts + 1
   where id = v_reset.id;

  return true;
end;
$$;

-- ---------------------------------------------------------------------------
-- 8. Grants: nothing in this file is reachable with the anonymous key.
--    Parent-facing readers and actions → authenticated (they check the caller themselves).
--    Account gateway → service_role only; the Edge Function is the only caller.
-- ---------------------------------------------------------------------------
revoke all on function rafiq.my_account() from public, anon;
revoke all on function rafiq.my_children() from public, anon;
revoke all on function rafiq.my_notifications() from public, anon;
revoke all on function rafiq.add_child(text, uuid) from public, anon;
revoke all on function rafiq.issue_student_invite(uuid) from public, anon;
revoke all on function rafiq.issue_student_reset(uuid) from public, anon;
revoke all on function rafiq.require_parent() from public, anon, authenticated;

revoke all on function rafiq.student_invite_claim(text, text) from public, anon, authenticated;
revoke all on function rafiq.student_invite_commit(uuid, uuid) from public, anon, authenticated;
revoke all on function rafiq.student_invite_release(uuid) from public, anon, authenticated;
revoke all on function rafiq.student_reset_claim(text) from public, anon, authenticated;
revoke all on function rafiq.student_reset_commit(uuid) from public, anon, authenticated;
revoke all on function rafiq.student_reset_release(uuid) from public, anon, authenticated;
revoke all on function rafiq.rate_limit_hit(text, int, interval) from public, anon, authenticated;

grant execute on function rafiq.my_account() to authenticated;
grant execute on function rafiq.my_children() to authenticated;
grant execute on function rafiq.my_notifications() to authenticated;
grant execute on function rafiq.add_child(text, uuid) to authenticated;
grant execute on function rafiq.issue_student_invite(uuid) to authenticated;
grant execute on function rafiq.issue_student_reset(uuid) to authenticated;

grant execute on function rafiq.student_invite_claim(text, text) to service_role;
grant execute on function rafiq.student_invite_commit(uuid, uuid) to service_role;
grant execute on function rafiq.student_invite_release(uuid) to service_role;
grant execute on function rafiq.student_reset_claim(text) to service_role;
grant execute on function rafiq.student_reset_commit(uuid) to service_role;
grant execute on function rafiq.student_reset_release(uuid) to service_role;
grant execute on function rafiq.rate_limit_hit(text, int, interval) to service_role;

revoke all on function rafiq.reserved_alias(text) from public, anon, authenticated;
revoke all on function rafiq.normalize_code(text) from public, anon, authenticated;
revoke all on function rafiq.normalize_alias(text) from public, anon, authenticated;
revoke all on function rafiq.valid_alias(text) from public, anon, authenticated;

-- Old signatures are dropped by exact name and argument list, so no privileged overload can
-- survive a re-run of this file. On a fresh project every line below is a no-op.
drop function if exists rafiq.redeem_student_invite(text, text, text);
drop function if exists rafiq.redeem_student_reset(text, text);
drop function if exists rafiq.create_confirmed_email_user(text, text, jsonb);
drop function if exists rafiq.crypt_password(text);
drop function if exists rafiq.crypto_bytes(int);
drop function if exists rafiq.pgcrypto_schema();
