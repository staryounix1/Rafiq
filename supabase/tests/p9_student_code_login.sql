-- Rafiq · P9 regression: a student enters with the parent's code, no password (0022).
--
-- Covers the path the app now uses:
--   * student_code_claim() finds the child behind a standing code, refuses an
--     unknown or malformed one, refuses a suspended child;
--   * a child with no login gets a deterministic address and, once the gateway
--     created that user, student_code_commit() binds it and is idempotent;
--   * commit refuses an account that is not this child's provisioned one;
--   * child_access_code() shows the code to the child's own parent only;
--   * rotate_child_access_code() replaces it, so the leaked code stops opening
--     anything and unused invites for the child expire;
--   * anon cannot execute anything, and the two service_role functions are not
--     reachable by a signed-in user.
--
-- Runs after p8_units_entries.sql; roles as in p5.

\set ON_ERROR_STOP on

create or replace function p9_assert(p_ok boolean, p_msg text)
returns void
language plpgsql
as $$
begin
  if p_ok is not true then
    raise exception 'FAILED: %', p_msg;
  end if;
  raise notice 'ok: %', p_msg;
end $$;

create or replace function p9_error(p_sql text)
returns text
language plpgsql
as $$
begin
  execute p_sql;
  return 'none';
exception when others then
  return sqlstate || ':' || sqlerrm;
end $$;

create or replace function p9_as(p_uid uuid)
returns void
language sql
as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, false);
$$;

create or replace function p9_as_anon()
returns void
language sql
as $$
  select set_config('request.jwt.claims', '{"role":"anon"}', false);
$$;

grant execute on function p9_assert(boolean, text) to authenticated, anon;
grant execute on function p9_error(text) to authenticated, anon;
grant execute on function p9_as(uuid) to authenticated, anon;
grant execute on function p9_as_anon() to authenticated, anon;

-- ---------------------------------------------------------------------------
-- 1. Fixtures: two parents, three children (one suspended), one stranger account.
-- ---------------------------------------------------------------------------
do $$
begin
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password,
                          email_confirmed_at, created_at, updated_at,
                          raw_app_meta_data, raw_user_meta_data,
                          is_sso_user, is_anonymous, deleted_at)
  values
    ('00000000-0000-0000-0000-000000000000', 'c9000000-0000-0000-0000-0000000000a1',
     'authenticated', 'authenticated', 'p9-parent-a@rafiq.test', null, now(), now(), now(),
     '{}'::jsonb, '{}'::jsonb, false, false, null),
    ('00000000-0000-0000-0000-000000000000', 'c9000000-0000-0000-0000-0000000000a2',
     'authenticated', 'authenticated', 'p9-parent-b@rafiq.test', null, now(), now(), now(),
     '{}'::jsonb, '{}'::jsonb, false, false, null)
  on conflict (id) do nothing;

  insert into rafiq.parent_accounts (id, auth_user_id, full_name, email, status)
  values
    ('c9000000-0000-0000-0000-0000000000b1', 'c9000000-0000-0000-0000-0000000000a1', 'ولي أمر P9 أ', 'p9-parent-a@rafiq.test', 'active'),
    ('c9000000-0000-0000-0000-0000000000b2', 'c9000000-0000-0000-0000-0000000000a2', 'ولي أمر P9 ب', 'p9-parent-b@rafiq.test', 'active')
  on conflict (id) do nothing;

  insert into rafiq.student_accounts (id, parent_id, full_name, invite_code, status, linked_at)
  values
    ('c9000000-0000-0000-0000-0000000000c1', 'c9000000-0000-0000-0000-0000000000b1', 'طفل P9 أ', 'P9AAAAAA', 'active', null),
    ('c9000000-0000-0000-0000-0000000000c2', 'c9000000-0000-0000-0000-0000000000b2', 'طفل P9 ب', 'P9BBBBBB', 'active', null),
    ('c9000000-0000-0000-0000-0000000000c3', 'c9000000-0000-0000-0000-0000000000b1', 'طفل P9 موقوف', 'P9CCCCCC', 'suspended', null),
    ('c9000000-0000-0000-0000-0000000000c4', 'c9000000-0000-0000-0000-0000000000b1', 'طفل P9 قديم', 'P96A1B', 'active', null)
  on conflict (id) do nothing;
end $$;

-- ---------------------------------------------------------------------------
-- 2. Grants: no anon, no signed-in user on the gateway functions.
-- ---------------------------------------------------------------------------
do $$
begin
  if has_function_privilege('anon', 'rafiq.student_code_claim(text)', 'execute') then
    raise exception 'anon can execute student_code_claim';
  end if;
  if has_function_privilege('authenticated', 'rafiq.student_code_claim(text)', 'execute') then
    raise exception 'authenticated can execute student_code_claim';
  end if;
  if has_function_privilege('authenticated', 'rafiq.student_code_commit(uuid, uuid)', 'execute') then
    raise exception 'authenticated can execute student_code_commit';
  end if;
  if not has_function_privilege('service_role', 'rafiq.student_code_claim(text)', 'execute') then
    raise exception 'service_role cannot execute student_code_claim';
  end if;
  if has_function_privilege('anon', 'rafiq.child_access_code(uuid)', 'execute') then
    raise exception 'anon can execute child_access_code';
  end if;
  if not has_function_privilege('authenticated', 'rafiq.rotate_child_access_code(uuid)', 'execute') then
    raise exception 'authenticated cannot execute rotate_child_access_code';
  end if;
  raise notice 'ok: 0022 functions are granted to the right roles only';
end $$;

-- ---------------------------------------------------------------------------
-- 3. Claim: the happy path and every refusal.
-- ---------------------------------------------------------------------------
do $$
declare
  v_claim jsonb;
  v_email text;
begin
  perform p9_as_anon();
  v_claim := rafiq.student_code_claim('P9AAAAAA');
  perform p9_assert(v_claim ->> 'ok' = 'true', 'a valid code claims the child');
  perform p9_assert(v_claim ->> 'student_id' = 'c9000000-0000-0000-0000-0000000000c1', 'claim returns the child id');
  perform p9_assert(v_claim ->> 'auth_user_id' is null, 'an unlinked child has no auth user yet');
  perform p9_assert(v_claim ->> 'email' = rafiq.student_code_email('c9000000-0000-0000-0000-0000000000c1'),
    'claim offers the deterministic address');

  v_email := rafiq.student_code_email('c9000000-0000-0000-0000-0000000000c1');
  perform p9_assert(v_email = 'child-c90000000000000000000000000000c1@students.rafiq.app',
    'the provisioned address keeps the shared student domain');

  v_claim := rafiq.student_code_claim('p9-aaa-aaa');
  perform p9_assert(v_claim ->> 'ok' = 'true', 'the code is accepted with spacing and dashes');

  v_claim := rafiq.student_code_claim('P9ZZZZZZ');
  perform p9_assert(v_claim ->> 'ok' = 'false' and v_claim ->> 'error' = 'code_not_found',
    'an unknown code is refused');

  v_claim := rafiq.student_code_claim('P9');
  perform p9_assert(v_claim ->> 'error' = 'code_not_found', 'a short code is refused');

  v_claim := rafiq.student_code_claim(null);
  perform p9_assert(v_claim ->> 'error' = 'code_not_found', 'a missing code is refused');

  v_claim := rafiq.student_code_claim('P9CCCCCC');
  perform p9_assert(v_claim ->> 'error' = 'child_suspended', 'a suspended child cannot enter');

  -- The two seeded children carry six-digit codes from before this migration.
  v_claim := rafiq.student_code_claim('P96A1B');
  perform p9_assert(v_claim ->> 'ok' = 'true', 'a six-character legacy code still opens the child');
end $$;

-- ---------------------------------------------------------------------------
-- 4. Commit: binds the provisioned user, refuses anyone else's.
-- ---------------------------------------------------------------------------
do $$
declare
  v_child uuid := 'c9000000-0000-0000-0000-0000000000c1';
  v_email text := rafiq.student_code_email('c9000000-0000-0000-0000-0000000000c1');
  v_user uuid := 'c9000000-0000-0000-0000-0000000000d1';
  v_claim jsonb;
  v_commit jsonb;
  v_linked uuid;
begin
  -- The gateway created this account for the child (rafiq_role = student).
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password,
                          email_confirmed_at, created_at, updated_at,
                          raw_app_meta_data, raw_user_meta_data,
                          is_sso_user, is_anonymous, deleted_at)
  values ('00000000-0000-0000-0000-000000000000', v_user,
          'authenticated', 'authenticated', v_email, null, now(), now(), now(),
          '{}'::jsonb, '{"rafiq_role":"student"}'::jsonb, false, false, null)
  on conflict (id) do nothing;

  v_commit := rafiq.student_code_commit(v_child, v_user);
  perform p9_assert(v_commit ->> 'ok' = 'true', 'commit binds the provisioned account');

  select s.auth_user_id into v_linked from rafiq.student_accounts s where s.id = v_child;
  perform p9_assert(v_linked = v_user, 'the child now carries the auth user');

  v_commit := rafiq.student_code_commit(v_child, v_user);
  perform p9_assert(v_commit ->> 'ok' = 'true', 'a retried commit is idempotent');

  v_claim := rafiq.student_code_claim('P9AAAAAA');
  perform p9_assert(v_claim ->> 'auth_user_id' = v_user::text, 'the claim returns the linked account');

  -- A parent account, and a student account belonging to another child, are refused.
  v_commit := rafiq.student_code_commit(v_child, 'c9000000-0000-0000-0000-0000000000a1');
  perform p9_assert(v_commit ->> 'error' = 'account_mismatch', 'a parent account cannot be bound');

  v_commit := rafiq.student_code_commit('c9000000-0000-0000-0000-0000000000c2', v_user);
  perform p9_assert(v_commit ->> 'error' = 'account_mismatch', 'an account of another child cannot be bound');

  v_commit := rafiq.student_code_commit(null, v_user);
  perform p9_assert(v_commit ->> 'error' = 'account_missing', 'a missing child is refused');

  v_commit := rafiq.student_code_commit(v_child, 'c9000000-0000-0000-0000-0000000000ff');
  perform p9_assert(v_commit ->> 'error' = 'account_missing', 'an unknown account is refused');
end $$;

-- ---------------------------------------------------------------------------
-- 5. The parent reads the code; nobody else does.
-- ---------------------------------------------------------------------------
do $$
declare
  v_code text;
  v_err text;
begin
  perform p9_as('c9000000-0000-0000-0000-0000000000a1');
  v_code := rafiq.child_access_code('c9000000-0000-0000-0000-0000000000c1');
  perform p9_assert(v_code = 'P9AAAAAA', 'the own parent reads the standing code');

  perform p9_as('c9000000-0000-0000-0000-0000000000a2');
  v_err := p9_error($q$select rafiq.child_access_code('c9000000-0000-0000-0000-0000000000c1')$q$);
  perform p9_assert(v_err like '%not_your_child%', 'another parent cannot read it');

  perform p9_as_anon();
  v_err := p9_error($q$select rafiq.child_access_code('c9000000-0000-0000-0000-0000000000c1')$q$);
  perform p9_assert(v_err <> 'none', 'anon cannot read it');
end $$;

-- ---------------------------------------------------------------------------
-- 6. Rotation: the leaked code stops working, the child stays linked.
-- ---------------------------------------------------------------------------
do $$
declare
  v_child uuid := 'c9000000-0000-0000-0000-0000000000c1';
  v_new text;
  v_claim jsonb;
  v_linked uuid;
  v_open int;
begin
  insert into rafiq.student_invites (id, student_id, code, expires_at)
  values ('c9000000-0000-0000-0000-0000000000e1', v_child, 'P9INVITE', now() + interval '1 day')
  on conflict (id) do nothing;

  perform p9_as('c9000000-0000-0000-0000-0000000000a1');
  v_new := rafiq.rotate_child_access_code(v_child);
  perform p9_assert(length(v_new) = 8, 'rotation returns an eight-character code');
  perform p9_assert(v_new <> 'P9AAAAAA', 'rotation changes the code');

  v_claim := rafiq.student_code_claim('P9AAAAAA');
  perform p9_assert(v_claim ->> 'error' = 'code_not_found', 'the old code stops working');

  v_claim := rafiq.student_code_claim(v_new);
  perform p9_assert(v_claim ->> 'ok' = 'true', 'the new code opens the account');
  perform p9_assert(v_claim ->> 'auth_user_id' = 'c9000000-0000-0000-0000-0000000000d1',
    'the child keeps its login after rotation');

  select count(*) into v_open
  from rafiq.student_invites i
  where i.student_id = v_child and i.used_at is null and i.expires_at > now();
  perform p9_assert(v_open = 0, 'unused invites for the child expire');

  select s.auth_user_id into v_linked from rafiq.student_accounts s where s.id = v_child;
  perform p9_assert(v_linked is not null, 'rotation keeps the linked account');
end $$;

-- ---------------------------------------------------------------------------
-- 7. A signed-in non-parent cannot rotate.
-- ---------------------------------------------------------------------------
do $$
declare
  v_err text;
begin
  perform p9_as('c9000000-0000-0000-0000-0000000000d1');
  v_err := p9_error($q$select rafiq.rotate_child_access_code('c9000000-0000-0000-0000-0000000000c1')$q$);
  perform p9_assert(v_err like '%not_a_parent%', 'a student account cannot rotate a code');
end $$;

select 'p9_student_code_login.sql: passed' as result;
