-- Rafiq · P5 regression: sign-up provisioning (0018).
--
-- Covers the chain that broke the parent sign-up on staging: the trigger on auth.users must
-- exist and call rafiq.handle_new_user(); a new sign-up must own its row from the start; a
-- missing or unknown role must never create a wrong row; a pre-existing row must never be
-- adopted by matching its e-mail; and rafiq.provision_missing_accounts() must repair the
-- accounts that were created without a row, repeatably and without duplicating anything.
--
-- Every block that writes raises on failure and runs inside begin … rollback, so no test
-- account survives the run.

\set ON_ERROR_STOP on

create or replace function p5_assert(p_ok boolean, p_msg text)
returns void
language plpgsql
as $$
begin
  if p_ok is not true then
    raise exception 'FAILED: %', p_msg;
  end if;
  raise notice 'ok: %', p_msg;
end $$;

-- Inserts an auth user the way GoTrue does and returns 'none' or 'SQLSTATE:message'.
create or replace function p5_signup(
  p_uid uuid,
  p_email text,
  p_user_meta jsonb default '{}'::jsonb,
  p_app_meta jsonb default '{"provider":"email","providers":["email"]}'::jsonb,
  p_confirmed timestamptz default now()
)
returns text
language plpgsql
as $$
begin
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password,
                          email_confirmed_at, created_at, updated_at,
                          raw_app_meta_data, raw_user_meta_data,
                          is_sso_user, is_anonymous, deleted_at)
  values ('00000000-0000-0000-0000-000000000000', p_uid, 'authenticated', 'authenticated',
          p_email, null, p_confirmed, now(), now(),
          p_app_meta, p_user_meta, false, false, null);
  return 'none';
exception
  when others then
    return sqlstate || ':' || sqlerrm;
end $$;

-- ---------------------------------------------------------------------------
-- 1. The trigger exists, is enabled, and calls the right function.
-- ---------------------------------------------------------------------------
do $$
declare
  v_enabled text;
  v_function regprocedure;
begin
  select t.tgenabled::text, t.tgfoid
    into v_enabled, v_function
  from pg_trigger t
  join pg_class c on c.oid = t.tgrelid
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'auth'
    and c.relname = 'users'
    and t.tgname = 'on_auth_user_created';

  perform p5_assert(v_enabled is not null, 'on_auth_user_created exists on auth.users');
  perform p5_assert(v_enabled <> 'D', 'on_auth_user_created is enabled');
  perform p5_assert(v_function = 'rafiq.handle_new_user()'::regprocedure,
                    'on_auth_user_created calls rafiq.handle_new_user()');
end $$;

-- ---------------------------------------------------------------------------
-- 2. A sign-up provisions exactly one correct row, and never a wrong one.
-- ---------------------------------------------------------------------------
begin;

do $$
declare
  v_parent uuid := gen_random_uuid();
  v_parent_email text := 'p5-parent-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8) || '@rafiq.test';
  v_teacher uuid := gen_random_uuid();
  v_teacher_email text := 'p5-teacher-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8) || '@rafiq.test';
  v_norole uuid := gen_random_uuid();
  v_norole_email text := 'p5-norole-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8) || '@rafiq.test';
  v_unknown uuid := gen_random_uuid();
  v_unknown_email text := 'p5-unknown-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8) || '@rafiq.test';
  v_appmeta uuid := gen_random_uuid();
  v_appmeta_email text := 'p5-appmeta-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8) || '@rafiq.test';
  v_student uuid := gen_random_uuid();
  v_student_email text := 'p5-student-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8) || '@rafiq.test';
  v_err text;
begin
  -- Parent: active row, owned by the same auth user, address stored in lower case.
  v_err := p5_signup(v_parent, upper(v_parent_email), '{"rafiq_role":"parent","full_name":"ولي أمر P5"}'::jsonb);
  perform p5_assert(v_err = 'none', 'a parent sign-up is accepted');
  perform p5_assert(
    exists (select 1 from rafiq.parent_accounts p
             where p.auth_user_id = v_parent and p.status = 'active'
               and p.email = lower(v_parent_email) and p.full_name = 'ولي أمر P5'),
    'the parent sign-up owns an active parent row with its e-mail and name');
  perform p5_assert(not exists (select 1 from rafiq.profiles pr where pr.id = v_parent),
                    'the parent sign-up gets no profiles row');

  -- Teacher: always pending.
  v_err := p5_signup(v_teacher, v_teacher_email, '{"rafiq_role":"teacher"}'::jsonb);
  perform p5_assert(v_err = 'none', 'a teacher sign-up is accepted');
  perform p5_assert(
    exists (select 1 from rafiq.teacher_accounts t
             where t.auth_user_id = v_teacher and t.status = 'pending'),
    'the teacher sign-up owns a pending teacher row');

  -- No role at all: accepted, no row, no wrong row anywhere.
  v_err := p5_signup(v_norole, v_norole_email);
  perform p5_assert(v_err = 'none', 'a sign-up without a role is accepted');
  perform p5_assert(
    not exists (select 1 from rafiq.parent_accounts where auth_user_id = v_norole)
    and not exists (select 1 from rafiq.teacher_accounts where auth_user_id = v_norole)
    and not exists (select 1 from rafiq.student_accounts where auth_user_id = v_norole),
    'a sign-up without a role creates no platform row');

  -- Unknown role: also no row.
  v_err := p5_signup(v_unknown, v_unknown_email, '{"rafiq_role":"admin"}'::jsonb);
  perform p5_assert(v_err = 'none', 'a sign-up with an unknown role is accepted');
  perform p5_assert(
    not exists (select 1 from rafiq.parent_accounts where auth_user_id = v_unknown)
    and not exists (select 1 from rafiq.teacher_accounts where auth_user_id = v_unknown),
    'an unknown role creates no platform row');

  -- Role only in raw_app_meta_data: the fallback still provisions the row.
  v_err := p5_signup(v_appmeta, v_appmeta_email, '{}'::jsonb,
                     '{"provider":"email","rafiq_role":"parent"}'::jsonb);
  perform p5_assert(v_err = 'none', 'a sign-up whose role sits in app metadata is accepted');
  perform p5_assert(
    exists (select 1 from rafiq.parent_accounts where auth_user_id = v_appmeta),
    'the app-metadata role fallback provisions a parent row');

  -- Student: the invite gateway owns that row; the trigger must not create one.
  v_err := p5_signup(v_student, v_student_email, '{"rafiq_role":"student"}'::jsonb);
  perform p5_assert(v_err = 'none', 'a student sign-up is accepted by the trigger');
  perform p5_assert(
    not exists (select 1 from rafiq.student_accounts where auth_user_id = v_student),
    'the trigger never creates a student row');
end $$;

rollback;

-- ---------------------------------------------------------------------------
-- 3. A pre-existing row is refused, never adopted by e-mail.
-- ---------------------------------------------------------------------------
begin;

do $$
declare
  v_legacy_email text := 'p5-legacy-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8) || '@rafiq.test';
  v_uid uuid := gen_random_uuid();
  v_legacy_id uuid;
  v_err text;
begin
  insert into rafiq.parent_accounts (full_name, email, status)
  values ('سجل قديم', v_legacy_email, 'active')
  returning id into v_legacy_id;

  v_err := p5_signup(v_uid, v_legacy_email, '{"rafiq_role":"parent"}'::jsonb);

  perform p5_assert(v_err like '%rafiq_email_in_use%',
                    'a sign-up whose e-mail belongs to an unlinked row is refused');
  perform p5_assert(not exists (select 1 from auth.users u where u.id = v_uid),
                    'the refused sign-up leaves no auth user behind');
  perform p5_assert((select auth_user_id from rafiq.parent_accounts where id = v_legacy_id) is null,
                    'the legacy row is not linked to the refused user');
end $$;

rollback;

-- ---------------------------------------------------------------------------
-- 4. The repair: accounts created without a row get one, repeatably, and nobody else.
-- ---------------------------------------------------------------------------
begin;

do $$
declare
  v_parent uuid := gen_random_uuid();
  v_parent_email text := 'p5-repair-parent-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8) || '@rafiq.test';
  v_teacher uuid := gen_random_uuid();
  v_teacher_email text := 'p5-repair-teacher-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8) || '@rafiq.test';
  v_unconfirmed uuid := gen_random_uuid();
  v_unconfirmed_email text := 'p5-repair-unconfirmed-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8) || '@rafiq.test';
  v_conflict uuid := gen_random_uuid();
  v_conflict_email text := 'p5-repair-conflict-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8) || '@rafiq.test';
  v_admin uuid := gen_random_uuid();
  v_admin_email text := 'p5-repair-admin-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8) || '@rafiq.test';
  v_conflict_row uuid;
  v_first jsonb;
  v_second jsonb;
  v_parents_before int;
  v_teachers_before int;
begin
  -- Users that predate the trigger: inserted with it disabled, exactly like the staging rows.
  execute 'alter table auth.users disable trigger on_auth_user_created';

  perform p5_signup(v_parent, v_parent_email, '{"rafiq_role":"parent","full_name":"ولي أمر مُصلح"}'::jsonb);
  perform p5_signup(v_teacher, v_teacher_email, '{"rafiq_role":"teacher"}'::jsonb);
  perform p5_signup(v_unconfirmed, v_unconfirmed_email, '{"rafiq_role":"parent"}'::jsonb, null, null);
  perform p5_signup(v_conflict, v_conflict_email, '{"rafiq_role":"parent"}'::jsonb);
  perform p5_signup(v_admin, v_admin_email, '{"rafiq_role":"parent"}'::jsonb);

  execute 'alter table auth.users enable trigger on_auth_user_created';

  -- The admin account is a profiles row by design and must be skipped.
  insert into rafiq.profiles (id, email, display_name, is_super_admin)
  values (v_admin, v_admin_email, 'مدير P5', true);

  -- An unlinked row that already carries the conflict user's address: never adopted.
  insert into rafiq.parent_accounts (full_name, email, status)
  values ('سجل متعارض', v_conflict_email, 'active')
  returning id into v_conflict_row;

  perform p5_assert(
    not exists (select 1 from rafiq.parent_accounts where auth_user_id in (v_parent, v_teacher)),
    'the pre-trigger users start without a platform row');

  v_first := rafiq.provision_missing_accounts();
  perform p5_assert((v_first ->> 'parents_created')::int = 1,
                    'the repair creates one parent row (got ' || (v_first ->> 'parents_created') || ')');
  perform p5_assert((v_first ->> 'teachers_created')::int = 1,
                    'the repair creates one teacher row (got ' || (v_first ->> 'teachers_created') || ')');

  perform p5_assert(
    exists (select 1 from rafiq.parent_accounts p
             where p.auth_user_id = v_parent and p.status = 'active'
               and p.email = v_parent_email and p.full_name = 'ولي أمر مُصلح'),
    'the repaired parent row belongs to the same auth user');
  perform p5_assert(
    exists (select 1 from rafiq.teacher_accounts t
             where t.auth_user_id = v_teacher and t.status = 'pending'),
    'the repaired teacher row is pending');

  perform p5_assert(
    not exists (select 1 from rafiq.parent_accounts where auth_user_id = v_unconfirmed),
    'an unconfirmed address is not repaired');
  perform p5_assert(
    not exists (select 1 from rafiq.parent_accounts where auth_user_id = v_conflict),
    'a user whose address matches an existing row gets no second row');
  perform p5_assert(
    (select auth_user_id from rafiq.parent_accounts where id = v_conflict_row) is null,
    'the existing row with that address is not adopted');
  perform p5_assert(
    not exists (select 1 from rafiq.parent_accounts where auth_user_id = v_admin),
    'a profiles (Super Admin) account gets no platform row');

  select count(*) into v_parents_before from rafiq.parent_accounts;
  select count(*) into v_teachers_before from rafiq.teacher_accounts;

  v_second := rafiq.provision_missing_accounts();
  perform p5_assert((v_second ->> 'parents_created')::int = 0
                    and (v_second ->> 'teachers_created')::int = 0,
                    'a second repair run creates nothing');
  perform p5_assert((select count(*) from rafiq.parent_accounts) = v_parents_before
                    and (select count(*) from rafiq.teacher_accounts) = v_teachers_before,
                    'a second repair run leaves the row counts unchanged');
  perform p5_assert(
    (select count(*) from rafiq.signup_repairs where auth_user_id in (v_parent, v_teacher)) = 2,
    'the repair records the two rows it created');

  perform p5_assert(
    (select state from rafiq.signup_health where auth_user_id = v_parent) = 'linked'
    and (select state from rafiq.signup_health where auth_user_id = v_teacher) = 'linked',
    'signup_health reports the repaired users as linked');
  perform p5_assert(
    (select state from rafiq.signup_health where auth_user_id = v_conflict) = 'email_conflict',
    'signup_health reports the e-mail collision instead of hiding it');
  perform p5_assert(
    not exists (select 1 from rafiq.signup_health where auth_user_id = v_unconfirmed),
    'signup_health skips an unconfirmed address');
  perform p5_assert(
    not exists (select 1 from rafiq.signup_health where auth_user_id = v_admin),
    'signup_health skips the Super Admin profiles account');

  -- The health view must be an operator view, not something an app JWT can read.
  perform p5_assert(has_table_privilege('anon', 'rafiq.signup_health', 'SELECT') is not true
                    and has_table_privilege('authenticated', 'rafiq.signup_health', 'SELECT') is not true,
                    'neither anon nor authenticated can read signup_health');
  perform p5_assert(has_table_privilege('authenticated', 'rafiq.signup_repairs', 'SELECT') is not true,
                    'authenticated cannot read signup_repairs');
end $$;

rollback;
