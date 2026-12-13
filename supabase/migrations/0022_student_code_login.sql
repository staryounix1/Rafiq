-- Rafiq · 0022: a student signs in with the parent's code alone, no password.
--
-- add_child() (0010_accounts_identity.sql:447-453) already mints a standing
-- eight-character rafiq.student_accounts.invite_code for every child, and the
-- parent is the only one who sees it. Until now that code only opened a 24-hour
-- student_invites row and the child then needed an alias and a password: lost or
-- forgotten, the child was locked out until the parent issued a reset code. This
-- makes the standing code the credential itself.
--
--   student_code_claim(code)          service_role: the child behind a code, or a refusal
--   student_code_commit(child, user)  service_role: binds the auth user provisioned at login
--   child_access_code(child)          the parent reads the code to hand over
--   rotate_child_access_code(child)   the parent replaces a leaked code
--
-- The invite and password path (student_invite_*, student_reset_*) is untouched
-- and keeps working, so an account that already has a password still enters.

-- ---------------------------------------------------------------------------
-- 1. The address a code-provisioned child gets
-- ---------------------------------------------------------------------------
-- Derived from the child id, so a retried login finds the same auth user instead
-- of minting a second one, and it can never collide with a chosen alias.
create or replace function rafiq.student_code_email(p_student_id uuid)
returns text
language sql
immutable
as $$
  select 'child-' || replace(coalesce(p_student_id, '00000000-0000-0000-0000-000000000000')::text, '-', '')
         || '@students.rafiq.app';
$$;

revoke all on function rafiq.student_code_email(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. Claim: code → child
-- ---------------------------------------------------------------------------
-- Four to twelve characters: add_child() mints eight, but two seeded children
-- carry the older six-digit codes, so the length is not fixed. The caller's
-- budget is enforced by the gateway (rate_limit_hit) before this runs: the code
-- is the secret, so a guess either matches a row or it does not.
create or replace function rafiq.student_code_claim(p_code text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = rafiq, public
as $$
declare
  v_code text := rafiq.normalize_code(p_code);
  v_student rafiq.student_accounts%rowtype;
  v_email text;
  v_existing uuid;
begin
  if v_code is null or length(v_code) < 4 or length(v_code) > 12 then
    return jsonb_build_object('ok', false, 'error', 'code_not_found');
  end if;

  select * into v_student
  from rafiq.student_accounts s
  where s.invite_code = v_code;

  if v_student.id is null then
    return jsonb_build_object('ok', false, 'error', 'code_not_found');
  end if;

  if v_student.status <> 'active' then
    return jsonb_build_object('ok', false, 'error', 'child_suspended');
  end if;

  if v_student.auth_user_id is not null then
    return jsonb_build_object(
      'ok', true,
      'student_id', v_student.id,
      'auth_user_id', v_student.auth_user_id,
      'full_name', v_student.full_name
    );
  end if;

  -- No login yet: an account is provisioned at the gateway and bound by commit.
  v_email := rafiq.student_code_email(v_student.id);

  select u.id into v_existing
  from auth.users u
  where lower(u.email) = v_email
    and u.deleted_at is null
  limit 1;

  return jsonb_build_object(
    'ok', true,
    'student_id', v_student.id,
    'auth_user_id', null,
    'existing_user_id', v_existing,
    'email', v_email,
    'full_name', v_student.full_name
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. Commit: bind the provisioned auth user to the child
-- ---------------------------------------------------------------------------
-- Only an account the gateway made for this very child is accepted: student
-- role, and the address derived from the child id. Idempotent, so a retried
-- login after a dropped response still succeeds.
create or replace function rafiq.student_code_commit(p_student_id uuid, p_auth_user_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = rafiq, public
as $$
declare
  v_email text;
  v_role text;
  v_current uuid;
begin
  if p_student_id is null or p_auth_user_id is null then
    return jsonb_build_object('ok', false, 'error', 'account_missing');
  end if;

  select lower(u.email), coalesce(u.raw_user_meta_data ->> 'rafiq_role', '')
    into v_email, v_role
  from auth.users u
  where u.id = p_auth_user_id;

  if v_email is null then
    return jsonb_build_object('ok', false, 'error', 'account_missing');
  end if;

  if v_role <> 'student' or v_email <> rafiq.student_code_email(p_student_id) then
    return jsonb_build_object('ok', false, 'error', 'account_mismatch');
  end if;

  update rafiq.student_accounts s
     set auth_user_id = p_auth_user_id,
         linked_at = coalesce(s.linked_at, now()),
         updated_at = now()
   where s.id = p_student_id
     and s.auth_user_id is null;

  if found then
    return jsonb_build_object(
      'ok', true,
      'student_id', p_student_id,
      'auth_user_id', p_auth_user_id
    );
  end if;

  select s.auth_user_id into v_current
  from rafiq.student_accounts s
  where s.id = p_student_id;

  if v_current = p_auth_user_id then
    return jsonb_build_object(
      'ok', true,
      'student_id', p_student_id,
      'auth_user_id', p_auth_user_id
    );
  end if;

  return jsonb_build_object('ok', false, 'error', 'account_mismatch');
end;
$$;

revoke all on function rafiq.student_code_claim(text) from public, anon, authenticated;
revoke all on function rafiq.student_code_commit(uuid, uuid) from public, anon, authenticated;
grant execute on function rafiq.student_code_claim(text) to service_role;
grant execute on function rafiq.student_code_commit(uuid, uuid) to service_role;

-- ---------------------------------------------------------------------------
-- 4. The parent reads and rotates the code
-- ---------------------------------------------------------------------------
create or replace function rafiq.child_access_code(p_child uuid)
returns text
language plpgsql
stable
security definer
set search_path = rafiq, public
as $$
declare
  v_parent uuid := rafiq.require_parent();
  v_code text;
begin
  if p_child is null then
    raise exception 'child_not_found';
  end if;

  select s.invite_code into v_code
  from rafiq.student_accounts s
  where s.id = p_child
    and s.parent_id = v_parent;

  if v_code is null then
    raise exception 'not_your_child';
  end if;

  return v_code;
end;
$$;

-- Replaces the code in place and expires every unused invite for the child, so
-- whichever copy leaked stops opening anything. Progress and the linked login
-- stay: only the way in changes.
create or replace function rafiq.rotate_child_access_code(p_child uuid)
returns text
language plpgsql
volatile
security definer
set search_path = rafiq, public
as $$
declare
  v_parent uuid := rafiq.require_parent();
  v_code text;
  v_try int := 0;
begin
  if p_child is null then
    raise exception 'child_not_found';
  end if;

  if not exists (
    select 1 from rafiq.student_accounts s
    where s.id = p_child and s.parent_id = v_parent
  ) then
    raise exception 'not_your_child';
  end if;

  loop
    v_try := v_try + 1;
    v_code := rafiq.random_code(8);
    exit when not exists (select 1 from rafiq.student_accounts s where s.invite_code = v_code)
          and not exists (select 1 from rafiq.student_invites i where i.code = v_code);
    if v_try >= 20 then
      raise exception 'code_generation_failed';
    end if;
  end loop;

  update rafiq.student_accounts
     set invite_code = v_code,
         updated_at = now()
   where id = p_child;

  update rafiq.student_invites
     set expires_at = least(expires_at, now())
   where student_id = p_child
     and used_at is null;

  return v_code;
end;
$$;

revoke all on function rafiq.child_access_code(uuid) from public, anon;
revoke all on function rafiq.rotate_child_access_code(uuid) from public, anon;
grant execute on function rafiq.child_access_code(uuid) to authenticated;
grant execute on function rafiq.rotate_child_access_code(uuid) to authenticated;
