-- Rafiq · P0 acceptance script for the STAGING project only.
-- Run with psql against staging after 0010 and 0011. Every block raises on failure and prints
-- a notice on success, so the script stops at the first problem:
--   psql "$STAGING_DATABASE_URL" -f supabase/tests/p0_accounts.sql
--
-- The only place this script writes to auth.users is where it simulates GoTrue: the account
-- gateway itself calls the Admin API, and the migration no longer touches auth.users at all.
\set ON_ERROR_STOP on

-- ---------------------------------------------------------------------------
-- 1. The new API exists and no old privileged signature survived.
-- ---------------------------------------------------------------------------
do $$
declare
  v_missing text;
  v_old int;
begin
  select string_agg(t.fn, ', ') into v_missing
  from (values
    ('rafiq.my_account()'),
    ('rafiq.my_children()'),
    ('rafiq.my_notifications()'),
    ('rafiq.add_child(text,uuid)'),
    ('rafiq.issue_student_invite(uuid)'),
    ('rafiq.issue_student_reset(uuid)'),
    ('rafiq.student_invite_claim(text,text)'),
    ('rafiq.student_invite_commit(uuid,uuid)'),
    ('rafiq.student_invite_release(uuid)'),
    ('rafiq.student_reset_claim(text)'),
    ('rafiq.student_reset_commit(uuid)'),
    ('rafiq.student_reset_release(uuid)'),
    ('rafiq.rate_limit_hit(text,int,interval)'),
    ('rafiq.student_email(text)'),
    ('rafiq.backfill_report()')
  ) as t(fn)
  where to_regprocedure(t.fn) is null;

  if v_missing is not null then
    raise exception 'missing functions: %', v_missing;
  end if;

  -- CREATE OR REPLACE with new arguments does NOT replace an old overload, so the old names
  -- are checked by prefix: any arity left behind would still be executable.
  select count(*) into v_old
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'rafiq'
    and (p.proname like 'redeem_student%' or p.proname in ('create_confirmed_email_user', 'crypt_password', 'crypto_bytes', 'pgcrypto_schema'));

  if v_old <> 0 then
    raise exception '% old privileged function(s) still exist', v_old;
  end if;

  raise notice 'ok: new API present, old signatures gone';
end;
$$;

-- ---------------------------------------------------------------------------
-- 2. Grants: anon reaches none of this file's functions, the gateway is service_role only.
-- ---------------------------------------------------------------------------
do $$
declare
  v_leak text;
  v_missing text;
  v_authenticated_leak text;
begin
  select string_agg(p.oid::regprocedure::text, ', ') into v_leak
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'rafiq'
    and p.proname in (
      'my_account', 'my_children', 'my_notifications', 'add_child',
      'issue_student_invite', 'issue_student_reset',
      'student_invite_claim', 'student_invite_commit', 'student_invite_release',
      'student_reset_claim', 'student_reset_commit', 'student_reset_release',
      'rate_limit_hit', 'student_email', 'random_code',
      'normalize_alias', 'normalize_code', 'valid_alias', 'reserved_alias',
      'handle_new_user', 'require_parent', 'backfill_report'
    )
    and has_function_privilege('anon', p.oid, 'execute');

  if v_leak is not null then
    raise exception 'anon can execute: %', v_leak;
  end if;

  select string_agg(t.fn, ', ') into v_missing
  from (values
    ('rafiq.student_invite_claim(text,text)'),
    ('rafiq.student_invite_commit(uuid,uuid)'),
    ('rafiq.student_invite_release(uuid)'),
    ('rafiq.student_reset_claim(text)'),
    ('rafiq.student_reset_commit(uuid)'),
    ('rafiq.student_reset_release(uuid)'),
    ('rafiq.rate_limit_hit(text,int,interval)')
  ) as t(fn)
  where not has_function_privilege('service_role', to_regprocedure(t.fn), 'execute');

  if v_missing is not null then
    raise exception 'service_role cannot execute the gateway: %', v_missing;
  end if;

  select string_agg(p.oid::regprocedure::text, ', ') into v_authenticated_leak
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'rafiq'
    and p.proname in (
      'student_invite_claim', 'student_invite_commit', 'student_invite_release',
      'student_reset_claim', 'student_reset_commit', 'student_reset_release', 'rate_limit_hit'
    )
    and has_function_privilege('authenticated', p.oid, 'execute');

  if v_authenticated_leak is not null then
    raise exception 'a signed-in user can call the gateway: %', v_authenticated_leak;
  end if;

  raise notice 'ok: grants are anon-free and gateway-only';
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. Alias and code rules.
-- ---------------------------------------------------------------------------
do $$
begin
  if not rafiq.valid_alias('yassine.2014') then
    raise exception 'valid alias rejected';
  end if;
  if rafiq.valid_alias(' اب') or rafiq.valid_alias('a') or rafiq.valid_alias('has space') then
    raise exception 'alias validation is loose';
  end if;
  if rafiq.reserved_alias('ADMIN') is not true then
    raise exception 'reserved alias not blocked';
  end if;
  if length(rafiq.random_code(8)) <> 8 then
    raise exception 'invite code is not 8 characters';
  end if;
  if rafiq.student_email('Yassine.2014') <> 'yassine.2014@students.rafiq.app' then
    raise exception 'student e-mail is not the platform domain';
  end if;
  raise notice 'ok: alias and code rules';
end;
$$;

-- Rate limit: the third call over a budget of two must be refused.
begin;

do $$
declare
  v_bucket text := 'test:' || gen_random_uuid();
begin
  if rafiq.rate_limit_hit(v_bucket, 2, interval '10 minutes') is not true then
    raise exception 'the first call was refused';
  end if;
  if rafiq.rate_limit_hit(v_bucket, 2, interval '10 minutes') is not true then
    raise exception 'the second call was refused';
  end if;
  if rafiq.rate_limit_hit(v_bucket, 2, interval '10 minutes') is not false then
    raise exception 'a call over the budget was allowed';
  end if;
  raise notice 'ok: rate limit';
end;
$$;

rollback;

-- ---------------------------------------------------------------------------
-- 4. Sign-up trigger: real platform rows, no profile row, no duplicate e-mail.
-- ---------------------------------------------------------------------------
begin;

do $$
declare
  v_uid uuid := gen_random_uuid();
  v_email text := 'zz.parent.' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8) || '@example.test';
  v_teacher_uid uuid := gen_random_uuid();
  v_teacher_email text := 'zz.teacher.' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8) || '@example.test';
begin
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password,
                          email_confirmed_at, created_at, updated_at,
                          raw_app_meta_data, raw_user_meta_data, is_sso_user, is_anonymous)
  values ('00000000-0000-0000-0000-000000000000', v_uid, 'authenticated', 'authenticated',
          v_email, null, now(), now(), now(),
          '{"provider":"email","providers":["email"]}'::jsonb,
          '{"rafiq_role":"parent","full_name":"ولي أمر اختبار"}'::jsonb, false, false);

  if not exists (select 1 from rafiq.parent_accounts where auth_user_id = v_uid) then
    raise exception 'signup trigger did not create a parent row';
  end if;
  if exists (select 1 from rafiq.profiles pr where pr.id = v_uid) then
    raise exception 'platform user must not get a profile row';
  end if;

  insert into auth.users (instance_id, id, aud, role, email, encrypted_password,
                          email_confirmed_at, created_at, updated_at,
                          raw_app_meta_data, raw_user_meta_data, is_sso_user, is_anonymous)
  values ('00000000-0000-0000-0000-000000000000', v_teacher_uid, 'authenticated', 'authenticated',
          v_teacher_email, null, now(), now(), now(),
          '{"provider":"email","providers":["email"]}'::jsonb,
          '{"rafiq_role":"teacher","full_name":"معلم اختبار"}'::jsonb, false, false);

  if not exists (
    select 1 from rafiq.teacher_accounts t where t.auth_user_id = v_teacher_uid and t.status = 'pending'
  ) then
    raise exception 'teacher sign-up must create a pending row';
  end if;

  -- A pre-existing platform row without an auth user (legacy data) must block the sign-up:
  -- otherwise the auth user would be created with no row to own it.
  declare
    v_legacy_email text := 'zz.legacy.' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8) || '@example.test';
  begin
    insert into rafiq.parent_accounts (full_name, email, status)
    values ('سجل قديم', v_legacy_email, 'active');

    begin
      insert into auth.users (instance_id, id, aud, role, email, encrypted_password,
                              email_confirmed_at, created_at, updated_at,
                              raw_app_meta_data, raw_user_meta_data, is_sso_user, is_anonymous)
      values ('00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated',
              v_legacy_email, null, now(), now(), now(),
              '{"provider":"email","providers":["email"]}'::jsonb,
              '{"rafiq_role":"parent"}'::jsonb, false, false);
      raise exception 'legacy e-mail sign-up was accepted';
    exception
      when others then
        if sqlerrm = 'legacy e-mail sign-up was accepted' then
          raise;
        end if;
        if sqlerrm not like '%rafiq_email_in_use%' then
          raise;
        end if;
    end;
  end;

  raise notice 'ok: trigger creates rows only, and refuses a legacy duplicate';
end;
$$;

rollback;

-- ---------------------------------------------------------------------------
-- 5. Gateway: claim → create (Admin API) → commit, single use, no half link.
-- ---------------------------------------------------------------------------
begin;

do $$
declare
  v_parent_uid uuid := gen_random_uuid();
  v_parent_email text := 'zz.parent.' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8) || '@example.test';
  v_parent uuid;
  v_child uuid;
  v_code text;
  v_alias text := 'zz.test.' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 6);
  v_email text;
  v_claim jsonb;
  v_result jsonb;
  v_student_uid uuid;
  v_other_child uuid;
  v_other_code text;
  v_attempts int;
  v_reset_code text;
begin
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password,
                          email_confirmed_at, created_at, updated_at,
                          raw_app_meta_data, raw_user_meta_data, is_sso_user, is_anonymous)
  values ('00000000-0000-0000-0000-000000000000', v_parent_uid, 'authenticated', 'authenticated',
          v_parent_email, null, now(), now(), now(),
          '{"provider":"email","providers":["email"]}'::jsonb,
          '{"rafiq_role":"parent","full_name":"ولي أمر اختبار"}'::jsonb, false, false);

  select id into v_parent from rafiq.parent_accounts where auth_user_id = v_parent_uid;
  if v_parent is null then
    raise exception 'signup trigger did not create a parent row';
  end if;

  perform set_config('request.jwt.claims',
    json_build_object('sub', v_parent_uid, 'role', 'authenticated')::text, true);

  v_child := rafiq.add_child('طفل اختبار', null);
  if v_child is null then
    raise exception 'add_child returned no id';
  end if;

  v_code := rafiq.issue_student_invite(v_child);
  if length(v_code) <> 8 then
    raise exception 'invite code is not 8 characters';
  end if;

  -- From here on the caller is the gateway.
  perform set_config('request.jwt.claims', '{"role":"service_role"}', true);
  v_email := rafiq.student_email(v_alias);

  -- 5.1 claim reserves the code
  v_claim := rafiq.student_invite_claim(v_code, v_alias);
  if (v_claim ->> 'ok')::boolean is not true then
    raise exception 'claim failed: %', v_claim;
  end if;
  if (v_claim ->> 'email') <> v_email then
    raise exception 'claim e-mail is not the platform domain: %', v_claim ->> 'email';
  end if;
  if (select claim_token from rafiq.student_invites where code = v_code) is null then
    raise exception 'claim token was not stored';
  end if;

  -- 5.2 a concurrent caller cannot take the same code
  v_result := rafiq.student_invite_claim(v_code, v_alias || 'b');
  if (v_result ->> 'error') <> 'invite_in_progress' then
    raise exception 'concurrent claim was allowed: %', v_result;
  end if;

  -- 5.3 the Admin API creates the user (GoTrue simulation, confirmed)
  v_student_uid := gen_random_uuid();
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password,
                          email_confirmed_at, created_at, updated_at,
                          raw_app_meta_data, raw_user_meta_data, is_sso_user, is_anonymous)
  values ('00000000-0000-0000-0000-000000000000', v_student_uid, 'authenticated', 'authenticated',
          v_email, null, now(), now(), now(),
          '{"provider":"email","providers":["email"]}'::jsonb,
          jsonb_build_object('rafiq_role', 'student', 'alias', v_alias), false, false);

  -- 5.4 commit refuses a user that is not the one this claim created
  v_result := rafiq.student_invite_commit((v_claim ->> 'claim')::uuid, v_parent_uid);
  if (v_result ->> 'error') <> 'account_mismatch' then
    raise exception 'a foreign user was accepted: %', v_result;
  end if;

  -- 5.5 commit links the child and burns the code
  v_result := rafiq.student_invite_commit((v_claim ->> 'claim')::uuid, v_student_uid);
  if (v_result ->> 'ok')::boolean is not true then
    raise exception 'commit failed: %', v_result;
  end if;
  if not exists (select 1 from rafiq.student_accounts where id = v_child and auth_user_id = v_student_uid) then
    raise exception 'child was not linked';
  end if;
  if (select used_at from rafiq.student_invites where code = v_code) is null then
    raise exception 'code was not burned';
  end if;
  if (select count(*) from rafiq.student_invites where student_id = v_child and used_at is null) > 0 then
    raise exception 'a live invite survived redemption';
  end if;

  -- 5.6 neither the code nor the stale claim works a second time
  v_result := rafiq.student_invite_claim(v_code, v_alias || 'c');
  if (v_result ->> 'error') <> 'invite_used' then
    raise exception 'a burned code was accepted: %', v_result;
  end if;
  v_result := rafiq.student_invite_commit((v_claim ->> 'claim')::uuid, v_student_uid);
  if (v_result ->> 'error') <> 'invite_not_found' then
    raise exception 'a stale claim was accepted: %', v_result;
  end if;

  -- 5.7 the parent sees the real link
  perform set_config('request.jwt.claims',
    json_build_object('sub', v_parent_uid, 'role', 'authenticated')::text, true);
  if not exists (select 1 from rafiq.my_children() c where c.id = v_child and c.has_login) then
    raise exception 'my_children did not report the new login';
  end if;
  if (select login_alias from rafiq.my_children() c where c.id = v_child) <> v_alias then
    raise exception 'my_children returned the wrong alias';
  end if;

  -- 5.8 a failed attempt is released and counted, and a taken alias is refused before any
  --     auth user is created
  v_other_child := rafiq.add_child('طفل ثانٍ', null);
  v_other_code := rafiq.issue_student_invite(v_other_child);

  perform set_config('request.jwt.claims', '{"role":"service_role"}', true);
  v_result := rafiq.student_invite_claim(v_other_code, v_alias);
  if (v_result ->> 'error') <> 'alias_taken' then
    raise exception 'a taken alias was accepted: %', v_result;
  end if;

  v_result := rafiq.student_invite_claim(v_other_code, v_alias || 'd');
  if (v_result ->> 'ok')::boolean is not true then
    raise exception 'second claim failed: %', v_result;
  end if;
  if rafiq.student_invite_release((v_result ->> 'claim')::uuid) is not true then
    raise exception 'release did not find the claim';
  end if;
  select attempts into v_attempts from rafiq.student_invites where code = v_other_code;
  if v_attempts <> 1 then
    raise exception 'release did not count the attempt (attempts=%)', v_attempts;
  end if;

  raise notice 'ok: claim/commit/release, single use, no half link';

  -- 5.9 reset: claim, the Admin API sets the password, commit burns the code
  perform set_config('request.jwt.claims',
    json_build_object('sub', v_parent_uid, 'role', 'authenticated')::text, true);
  v_reset_code := rafiq.issue_student_reset(v_child);

  perform set_config('request.jwt.claims', '{"role":"service_role"}', true);
  v_result := rafiq.student_reset_claim(v_reset_code);
  if (v_result ->> 'ok')::boolean is not true then
    raise exception 'reset claim failed: %', v_result;
  end if;
  if (v_result ->> 'auth_user_id')::uuid <> v_student_uid then
    raise exception 'reset claim pointed at the wrong account';
  end if;

  v_result := rafiq.student_reset_commit((v_result ->> 'claim')::uuid);
  if (v_result ->> 'ok')::boolean is not true then
    raise exception 'reset commit failed: %', v_result;
  end if;

  v_result := rafiq.student_reset_claim(v_reset_code);
  if (v_result ->> 'error') <> 'reset_used' then
    raise exception 'a burned reset code was accepted: %', v_result;
  end if;

  raise notice 'ok: reset code is single use';
end;
$$;

rollback;

-- ---------------------------------------------------------------------------
-- 6. Backfill report.
-- ---------------------------------------------------------------------------
do $$
declare
  v_summary jsonb;
begin
  select summary into v_summary from rafiq.backfill_report() limit 1;
  if v_summary is null then
    raise exception '0011 wrote no backfill report';
  end if;
  if not (v_summary ? 'parents_linked' and v_summary ? 'teachers_linked'
          and v_summary ? 'parents_role_mismatch' and v_summary ? 'teachers_role_mismatch') then
    raise exception 'backfill report is missing counters: %', v_summary;
  end if;
  raise notice 'ok: backfill report %', v_summary;
end;
$$;
