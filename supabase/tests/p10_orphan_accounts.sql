-- Rafiq · P10 regression: an account with no platform row is no longer a dead end (0023).
--
-- The state under test is the one the app reported on staging: a confirmed auth.users row
-- with no parent_accounts / teacher_accounts / student_accounts row behind it. 0018's
-- trigger only writes a row for a declared parent/teacher role, so a sign-up that declared
-- nothing (or declared 'student', which the trigger ignores) lands exactly there.
--
-- Covers:
--   * rafiq.admin_orphan_accounts() lists confirmed identities with no platform row and no
--     admin profile, flags an address already carried by another row, refuses everybody who
--     is not a Super Admin, and keeps the list in step as accounts are linked;
--   * rafiq.admin_link_orphan_account() links one identity to parent / teacher / student in
--     a single call, validates the level, refuses a second link, and never touches a row
--     that already holds the address;
--   * rafiq.claim_platform_account() lets the signed-in user link himself: parent and
--     student immediately active, teacher parked at 'pending', nothing accepted without a
--     confirmed address, a real name or — for a student — a live level;
--   * every link lands in rafiq.orphan_links with its source;
--   * anon reaches none of the three, and the internal helpers stay closed to signed-in users.
--
-- Runs after p9_student_code_login.sql; roles as in p5.

\set ON_ERROR_STOP on

create or replace function p10_assert(p_ok boolean, p_msg text)
returns void
language plpgsql
as $$
begin
  if p_ok is not true then
    raise exception 'FAILED: %', p_msg;
  end if;
  raise notice 'ok: %', p_msg;
end $$;

create or replace function p10_error(p_sql text)
returns text
language plpgsql
as $$
begin
  execute p_sql;
  return 'none';
exception when others then
  return sqlstate || ':' || sqlerrm;
end $$;

create or replace function p10_as(p_uid uuid)
returns void
language sql
as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, false);
$$;

create or replace function p10_as_anon()
returns void
language sql
as $$
  select set_config('request.jwt.claims', '{"role":"anon"}', false);
$$;

-- How many of this test's own orphans are still in the list (other tests leave orphans too).
create or replace function p10_orphans()
returns int
language sql
as $$
  select count(*)::int from rafiq.admin_orphan_accounts() o where o.email like 'p10-%@rafiq.test';
$$;

grant execute on function p10_assert(boolean, text) to authenticated, anon;
grant execute on function p10_error(text) to authenticated, anon;
grant execute on function p10_as(uuid) to authenticated, anon;
grant execute on function p10_as_anon() to authenticated, anon;
grant execute on function p10_orphans() to authenticated, anon;

-- ---------------------------------------------------------------------------
-- 1. Fixtures
--    a0  Super Admin inside the panel (a profiles row, not a platform account)
--    b1  signed up before choosing a role      -> orphan, no declared role
--    b2  signed up declaring 'student'         -> orphan, the trigger ignores students
--    b3  same address as a parent row owned by nobody -> orphan flagged email_conflict
--    b4  never confirmed the address           -> not an orphan the panel can act on
-- ---------------------------------------------------------------------------
do $$
begin
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password,
                          email_confirmed_at, created_at, updated_at,
                          raw_app_meta_data, raw_user_meta_data,
                          is_sso_user, is_anonymous, deleted_at)
  values
    ('00000000-0000-0000-0000-000000000000', 'ca000000-0000-0000-0000-0000000000a0',
     'authenticated', 'authenticated', 'p10-admin@rafiq.test', null, now(), now(), now(),
     '{}'::jsonb, '{}'::jsonb, false, false, null),
    ('00000000-0000-0000-0000-000000000000', 'ca000000-0000-0000-0000-0000000000b1',
     'authenticated', 'authenticated', 'p10-orphan-parent@rafiq.test', null, now(), now(), now(),
     '{}'::jsonb, '{"full_name":"أم أحمد"}'::jsonb, false, false, null),
    ('00000000-0000-0000-0000-000000000000', 'ca000000-0000-0000-0000-0000000000b2',
     'authenticated', 'authenticated', 'p10-orphan-student@rafiq.test', null, now(), now(), now(),
     '{}'::jsonb, '{"full_name":"سارة","rafiq_role":"student"}'::jsonb, false, false, null),
    ('00000000-0000-0000-0000-000000000000', 'ca000000-0000-0000-0000-0000000000b3',
     'authenticated', 'authenticated', 'p10-taken@rafiq.test', null, now(), now(), now(),
     '{}'::jsonb, '{}'::jsonb, false, false, null),
    ('00000000-0000-0000-0000-000000000000', 'ca000000-0000-0000-0000-0000000000b4',
     'authenticated', 'authenticated', 'p10-unconfirmed@rafiq.test', null, null, now(), now(),
     '{}'::jsonb, '{}'::jsonb, false, false, null)
  on conflict (id) do nothing;

  insert into rafiq.profiles (id, email, display_name, is_super_admin, active)
  values ('ca000000-0000-0000-0000-0000000000a0', 'p10-admin@rafiq.test', 'مدير P10', true, true)
  on conflict (id) do nothing;

  -- A parent row whose address is the same as b3 but which is owned by nobody: 0023
  -- reports it as email_conflict instead of adopting it (decision 2 in 0018).
  insert into rafiq.parent_accounts (id, auth_user_id, full_name, email, status)
  values ('ca000000-0000-0000-0000-0000000000c3', null, 'ولي أمر قديم', 'p10-taken@rafiq.test', 'active')
  on conflict (id) do nothing;

  -- The admin owns a student row, so it is linked and must never show up as an orphan.
  insert into rafiq.student_accounts (id, auth_user_id, full_name, invite_code, status)
  values ('ca000000-0000-0000-0000-0000000000d1', 'ca000000-0000-0000-0000-0000000000a0',
          'مدير مربوط', 'P10ADMIN', 'active')
  on conflict (id) do nothing;
end $$;

-- ---------------------------------------------------------------------------
-- 2. Grants: anon reaches nothing; the helpers stay closed.
-- ---------------------------------------------------------------------------
do $$
begin
  if has_function_privilege('anon', 'rafiq.admin_orphan_accounts()', 'execute') then
    raise exception 'anon can execute admin_orphan_accounts';
  end if;
  if has_function_privilege('anon', 'rafiq.admin_link_orphan_account(uuid, text, text, uuid, uuid)', 'execute') then
    raise exception 'anon can execute admin_link_orphan_account';
  end if;
  if has_function_privilege('anon', 'rafiq.claim_platform_account(text, text, uuid)', 'execute') then
    raise exception 'anon can execute claim_platform_account';
  end if;
  if not has_function_privilege('authenticated', 'rafiq.admin_orphan_accounts()', 'execute') then
    raise exception 'authenticated cannot execute admin_orphan_accounts';
  end if;
  if not has_function_privilege('authenticated', 'rafiq.admin_link_orphan_account(uuid, text, text, uuid, uuid)', 'execute') then
    raise exception 'authenticated cannot execute admin_link_orphan_account';
  end if;
  if not has_function_privilege('authenticated', 'rafiq.claim_platform_account(text, text, uuid)', 'execute') then
    raise exception 'authenticated cannot execute claim_platform_account';
  end if;
  if has_function_privilege('authenticated', 'rafiq.orphan_insert_account(uuid, text, text, text, uuid, uuid, text)', 'execute') then
    raise exception 'authenticated can execute the internal insert helper';
  end if;
  if has_function_privilege('authenticated', 'rafiq.orphan_linked_role(uuid)', 'execute') then
    raise exception 'authenticated can execute orphan_linked_role';
  end if;
  if has_function_privilege('authenticated', 'rafiq.orphan_email_taken(text, uuid)', 'execute') then
    raise exception 'authenticated can execute orphan_email_taken';
  end if;
  raise notice 'ok: 0023 functions are granted to the right roles only';
end $$;

-- ---------------------------------------------------------------------------
-- 3. The list: only a Super Admin sees it, and it names every orphan correctly.
-- ---------------------------------------------------------------------------
do $$
begin
  perform p10_as('ca000000-0000-0000-0000-0000000000b1');
  perform p10_assert(
    p10_error('select * from rafiq.admin_orphan_accounts()') like '%not_authorized%',
    'a signed-in non-admin cannot list orphans');

  perform p10_as_anon();
  perform p10_assert(
    p10_error('select * from rafiq.admin_orphan_accounts()') <> 'none',
    'anon cannot list orphans');

  perform p10_as('ca000000-0000-0000-0000-0000000000a0');

  perform p10_assert(p10_orphans() = 3, 'the three confirmed orphans are listed');

  perform p10_assert(
    exists (select 1 from rafiq.admin_orphan_accounts() o
            where o.email = 'p10-orphan-parent@rafiq.test'
              and o.full_name = 'أم أحمد'
              and o.declared_role is null
              and o.state = 'missing_account'),
    'an orphan keeps the name from its sign-up metadata');

  perform p10_assert(
    exists (select 1 from rafiq.admin_orphan_accounts() o
            where o.email = 'p10-orphan-student@rafiq.test'
              and o.declared_role = 'student'),
    'the role the sign-up declared is carried through to the panel');

  perform p10_assert(
    (select o.state from rafiq.admin_orphan_accounts() o where o.email = 'p10-taken@rafiq.test')
      = 'email_conflict',
    'an address already carried by a row is flagged');

  perform p10_assert(
    not exists (select 1 from rafiq.admin_orphan_accounts() o
                where o.email = 'p10-unconfirmed@rafiq.test'),
    'an unconfirmed identity is not listed: it cannot sign in yet');

  perform p10_assert(
    not exists (select 1 from rafiq.admin_orphan_accounts() o
                where o.email = 'p10-admin@rafiq.test'),
    'the admin profile is not a platform orphan');
end $$;

-- ---------------------------------------------------------------------------
-- 4. Admin linking: student with a level, parent, and every refusal.
-- ---------------------------------------------------------------------------
do $$
declare
  v_level uuid;
  v_res jsonb;
  v_student uuid;
begin
  perform p10_as('ca000000-0000-0000-0000-0000000000a0');

  perform p10_assert(
    (rafiq.admin_link_orphan_account('ca000000-0000-0000-0000-0000000000b2', 'king') ->> 'error')
      = 'invalid_role',
    'an unknown role is refused');

  perform p10_as('ca000000-0000-0000-0000-0000000000b1');
  perform p10_assert(
    p10_error('select rafiq.admin_link_orphan_account(''ca000000-0000-0000-0000-0000000000b1'', ''parent'')')
      like '%not_authorized%',
    'a signed-in non-admin cannot link anybody');
  perform p10_as('ca000000-0000-0000-0000-0000000000a0');

  v_res := rafiq.admin_link_orphan_account(
    'ca000000-0000-0000-0000-0000000000a0', 'parent');
  perform p10_assert(v_res ->> 'error' = 'already_linked',
    'an identity that already owns a row is refused');

  v_res := rafiq.admin_link_orphan_account(
    'ca000000-0000-0000-0000-0000000000b2', 'student', null, null, null);
  perform p10_assert(v_res ->> 'error' = 'invalid_level', 'a student link needs a real level');

  select id into v_level from rafiq.child_level_options() limit 1;
  perform p10_assert(v_level is not null, 'the curriculum seeds at least one active level');

  v_res := rafiq.admin_link_orphan_account(
    'ca000000-0000-0000-0000-0000000000b2', 'student', null, v_level, null);
  perform p10_assert(v_res ->> 'ok' = 'true', 'a student is linked in one call');
  perform p10_assert(v_res ->> 'role' = 'student', 'the call reports the linked role');
  v_student := (v_res ->> 'account_id')::uuid;

  perform p10_assert(
    exists (select 1 from rafiq.student_accounts s
            where s.id = v_student
              and s.auth_user_id = 'ca000000-0000-0000-0000-0000000000b2'
              and s.level_id = v_level
              and s.status = 'active'
              and s.full_name = 'سارة'
              and s.invite_code is not null),
    'the student row is active, on the chosen level, with a standing code');

  perform p10_assert(
    exists (select 1 from rafiq.orphan_links l
            where l.auth_user_id = 'ca000000-0000-0000-0000-0000000000b2'
              and l.role = 'student' and l.source = 'admin' and l.account_id = v_student),
    'the link is audited with its source');

  perform p10_as('ca000000-0000-0000-0000-0000000000b2');
  perform p10_assert(
    exists (select 1 from rafiq.my_account() a where a.role = 'student' and a.id = v_student),
    'my_account() resolves the freshly linked student');
  perform p10_as('ca000000-0000-0000-0000-0000000000a0');

  v_res := rafiq.admin_link_orphan_account(
    'ca000000-0000-0000-0000-0000000000b1', 'parent');
  perform p10_assert(v_res ->> 'ok' = 'true', 'a parent is linked in one call');
  perform p10_assert(v_res ->> 'name' = 'أم أحمد', 'the sign-up name is kept unless overridden');
  perform p10_assert(
    exists (select 1 from rafiq.parent_accounts p
            where p.id = (v_res ->> 'account_id')::uuid
              and p.auth_user_id = 'ca000000-0000-0000-0000-0000000000b1'
              and p.status = 'active'),
    'the parent row is active and carries the identity');

  -- The address conflict: the existing row is left alone and nothing is created.
  v_res := rafiq.admin_link_orphan_account(
    'ca000000-0000-0000-0000-0000000000b3', 'parent');
  perform p10_assert(v_res ->> 'error' = 'email_conflict', 'a taken address is refused, never adopted');
  perform p10_assert(
    (select count(*) from rafiq.parent_accounts where lower(email) = 'p10-taken@rafiq.test') = 1,
    'the existing row is neither duplicated nor rewritten');
end $$;

-- ---------------------------------------------------------------------------
-- 5. Self-service claim: the signed-in user links himself.
-- ---------------------------------------------------------------------------
do $$
declare
  v_res jsonb;
begin
  perform p10_as_anon();
  perform p10_assert(
    (rafiq.claim_platform_account('parent', 'زائر') ->> 'error') = 'not_signed_in',
    'a stranger cannot claim anything');

  perform p10_as('ca000000-0000-0000-0000-0000000000b3');
  perform p10_assert(
    (rafiq.claim_platform_account('parent', 'اسم تجريبي') ->> 'error') = 'email_conflict',
    'a user whose address is already carried by a row is sent to the admin');
  perform p10_assert(
    not exists (select 1 from rafiq.parent_accounts
                where auth_user_id = 'ca000000-0000-0000-0000-0000000000b3'),
    'a refused claim writes no row');

  perform p10_as('ca000000-0000-0000-0000-0000000000b4');
  perform p10_assert(
    (rafiq.claim_platform_account('parent', 'مستخدم غير مؤكد') ->> 'error') = 'email_not_confirmed',
    'an unconfirmed address cannot claim');

  -- A new identity that picks 'teacher': parked at pending, exactly like the sign-up trigger.
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password,
                          email_confirmed_at, created_at, updated_at,
                          raw_app_meta_data, raw_user_meta_data,
                          is_sso_user, is_anonymous, deleted_at)
  values ('00000000-0000-0000-0000-000000000000', 'ca000000-0000-0000-0000-0000000000b5',
          'authenticated', 'authenticated', 'p10-teacher@rafiq.test', null, now(), now(), now(),
          '{}'::jsonb, '{"full_name":"أستاذ خالد"}'::jsonb, false, false, null)
  on conflict (id) do nothing;

  perform p10_as('ca000000-0000-0000-0000-0000000000b5');
  v_res := rafiq.claim_platform_account('teacher', '');
  perform p10_assert(v_res ->> 'ok' = 'true', 'the stored name is used when the field is empty');
  perform p10_assert(v_res ->> 'status' = 'pending', 'a self-linked teacher waits for review');
  perform p10_assert(
    exists (select 1 from rafiq.teacher_accounts t
            where t.auth_user_id = 'ca000000-0000-0000-0000-0000000000b5'
              and t.status = 'pending' and t.full_name = 'أستاذ خالد'),
    'the teacher row is pending and named from the sign-up');
end $$;

-- ---------------------------------------------------------------------------
-- 6. Self-linking a student, and the second attempt.
-- ---------------------------------------------------------------------------
do $$
declare
  v_level uuid;
  v_res jsonb;
begin
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password,
                          email_confirmed_at, created_at, updated_at,
                          raw_app_meta_data, raw_user_meta_data,
                          is_sso_user, is_anonymous, deleted_at)
  values ('00000000-0000-0000-0000-000000000000', 'ca000000-0000-0000-0000-0000000000b6',
          'authenticated', 'authenticated', 'p10-self-student@rafiq.test', null, now(), now(), now(),
          '{}'::jsonb, '{}'::jsonb, false, false, null)
  on conflict (id) do nothing;

  perform p10_as('ca000000-0000-0000-0000-0000000000b6');

  perform p10_assert(
    (rafiq.claim_platform_account('student', 'نور') ->> 'error') = 'invalid_level',
    'a student claim needs a level');

  select id into v_level from rafiq.child_level_options() limit 1;
  perform p10_assert(
    (rafiq.claim_platform_account('student', 'ن', v_level) ->> 'error') = 'invalid_name',
    'a one-letter name is refused');

  v_res := rafiq.claim_platform_account('student', 'نور', v_level);
  perform p10_assert(v_res ->> 'ok' = 'true', 'a student claims his own account');
  perform p10_assert(v_res ->> 'status' = 'active', 'a self-linked student starts active');
  perform p10_assert(
    exists (select 1 from rafiq.student_accounts s
            where s.auth_user_id = 'ca000000-0000-0000-0000-0000000000b6'
              and s.level_id = v_level and s.status = 'active' and s.full_name = 'نور'),
    'the student row carries the identity, the name and the level');

  perform p10_assert(
    exists (select 1 from rafiq.orphan_links l
            where l.auth_user_id = 'ca000000-0000-0000-0000-0000000000b6' and l.source = 'self'),
    'the self link is audited');

  perform p10_assert(
    (rafiq.claim_platform_account('parent', 'نور') ->> 'error') = 'already_linked',
    'a second claim is refused');
  perform p10_assert(
    (select count(*) from rafiq.student_accounts
     where auth_user_id = 'ca000000-0000-0000-0000-0000000000b6') = 1,
    'one identity keeps exactly one platform row');
end $$;

-- ---------------------------------------------------------------------------
-- 7. The list shrinks as the orphans are linked.
-- ---------------------------------------------------------------------------
do $$
begin
  perform p10_as('ca000000-0000-0000-0000-0000000000a0');
  perform p10_assert(p10_orphans() = 1, 'only the address-conflict orphan is left in the list');
  perform p10_assert(
    exists (select 1 from rafiq.admin_orphan_accounts() o where o.email = 'p10-taken@rafiq.test'),
    'the conflict stays visible until somebody resolves the old row by hand');
end $$;
