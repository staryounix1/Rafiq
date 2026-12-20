#!/usr/bin/env bash
# Rafiq · runs supabase/tests/p0_accounts.sql against a throwaway local PostgreSQL.
#
#   bash supabase/tests/run_local.sh
#
# It creates a temporary cluster, stubs the three Supabase roles and a minimal auth schema,
# applies every migration in supabase/migrations in name order, runs the acceptance script and
# tears everything down. It never touches a Supabase project and needs no credentials.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
BIN="${PGBIN:-$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1)}"
[ -x "$BIN/initdb" ] || { echo "initdb not found; set PGBIN to a PostgreSQL bin directory" >&2; exit 1; }

PORT="${PGPORT:-5544}"
WORK="$(mktemp -d)"
DATA="$WORK/data"
SOCK="$WORK/sock"
mkdir -p "$SOCK"

stop() {
  "$BIN/pg_ctl" -D "$DATA" stop -m immediate >/dev/null 2>&1 || true
  rm -rf "$WORK"
}
trap stop EXIT

"$BIN/initdb" -D "$DATA" -U postgres --auth=trust >/dev/null
"$BIN/pg_ctl" -D "$DATA" -o "-p $PORT -k $SOCK" -l "$WORK/pg.log" start >/dev/null

PSQL=("$BIN/psql" -h "$SOCK" -p "$PORT" -U postgres -q -v ON_ERROR_STOP=1)

"${PSQL[@]}" -d postgres -c "create role anon nologin noinherit" \
  -c "create role authenticated nologin noinherit" \
  -c "create role service_role nologin noinherit bypassrls" \
  -c "create database rafiq"

cat > "$WORK/stub.sql" <<'SQL'
create schema if not exists auth;

create table auth.users (
  instance_id uuid,
  id uuid primary key,
  aud text,
  role text,
  email text unique,
  encrypted_password text,
  email_confirmed_at timestamptz,
  last_sign_in_at timestamptz,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  raw_app_meta_data jsonb,
  raw_user_meta_data jsonb,
  is_sso_user boolean default false,
  is_anonymous boolean default false,
  deleted_at timestamptz
);

create table auth.identities (
  id uuid primary key,
  provider_id text,
  user_id uuid references auth.users(id) on delete cascade,
  identity_data jsonb,
  provider text,
  last_sign_in_at timestamptz,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create or replace function auth.uid() returns uuid
language sql stable as $$
  select nullif(current_setting('request.jwt.claims', true)::json ->> 'sub', '')::uuid
$$;

grant usage on schema auth to anon, authenticated, service_role;
grant select on auth.users to authenticated, service_role;
SQL

"${PSQL[@]}" -d rafiq -f "$WORK/stub.sql"

for file in "$ROOT"/supabase/migrations/*.sql; do
  case "$(basename "$file")" in
    0013_*|0016_*) continue ;;
  esac
  "${PSQL[@]}" -d rafiq -f "$file" >/dev/null
  echo "applied $(basename "$file")"
done

# Rows as the old build left them, then 0013 itself, so the one-time quarantine
# runs against a realistic database instead of being faked after the fact.
"${PSQL[@]}" -d rafiq -f "$ROOT/supabase/tests/p2_continuity_seed.sql"
echo "p2_continuity_seed.sql: pre-0013 state seeded"

for file in "$ROOT"/supabase/migrations/0013_*.sql; do
  "${PSQL[@]}" -d rafiq -f "$file" >/dev/null
  echo "applied $(basename "$file")"
done

# 0016 reads the helpers 0013 defines, so it lands after them.
for file in "$ROOT"/supabase/migrations/0016_*.sql; do
  "${PSQL[@]}" -d rafiq -f "$file" >/dev/null
  echo "applied $(basename "$file")"
done

"${PSQL[@]}" -d rafiq -f "$ROOT/supabase/tests/p0_accounts.sql"
echo "p0_accounts.sql: passed"

"${PSQL[@]}" -d rafiq -f "$ROOT/supabase/tests/p1_lesson_progress.sql"
echo "p1_lesson_progress.sql: passed"

"${PSQL[@]}" -d rafiq -f "$ROOT/supabase/tests/p2_lesson_progress_continuity.sql"
echo "p2_lesson_progress_continuity.sql: passed"

"${PSQL[@]}" -d rafiq -f "$ROOT/supabase/tests/p3_curriculum.sql"
echo "p3_curriculum.sql: passed"

"${PSQL[@]}" -d rafiq -f "$ROOT/supabase/tests/p4_attempt_integrity.sql"
echo "p4_attempt_integrity.sql: passed"

"${PSQL[@]}" -d rafiq -f "$ROOT/supabase/tests/p5_admin_read_and_progress.sql"
echo "p5_admin_read_and_progress.sql: passed"

"${PSQL[@]}" -d rafiq -f "$ROOT/supabase/tests/p5_signup_provisioning.sql"
echo "p5_signup_provisioning.sql: passed"

"${PSQL[@]}" -d rafiq -f "$ROOT/supabase/tests/p6_child_level.sql"
echo "p6_child_level.sql: passed"

"${PSQL[@]}" -d rafiq -f "$ROOT/supabase/tests/p7_official_levels.sql"
echo "p7_official_levels.sql: passed"

"${PSQL[@]}" -d rafiq -f "$ROOT/supabase/tests/p8_units_entries.sql"
echo "p8_units_entries.sql: passed"

"${PSQL[@]}" -d rafiq -f "$ROOT/supabase/tests/p9_student_code_login.sql"
echo "p9_student_code_login.sql: passed"

"${PSQL[@]}" -d rafiq -f "$ROOT/supabase/tests/p10_orphan_accounts.sql"
echo "p10_orphan_accounts.sql: passed"

"${PSQL[@]}" -d rafiq -f "$ROOT/supabase/tests/p11_lesson_plan.sql"
echo "p11_lesson_plan.sql: passed"

"${PSQL[@]}" -d rafiq -f "$ROOT/supabase/tests/p12_child_next_lesson.sql"
echo "p12_child_next_lesson.sql: passed"

"${PSQL[@]}" -d rafiq -f "$ROOT/supabase/tests/p13_teacher_copilot.sql"
echo "p13_teacher_copilot.sql: passed"

# Rollback smoke: 0016_down restores the 0013 + 0014 shape, and 0016 re-applies.
cat > "$WORK/rollback_check_0016.sql" <<'SQL'
do $$
declare v_err text;
begin
  if has_table_privilege('anon', 'rafiq.lesson_skills', 'SELECT') is not true then
    raise exception 'rollback did not restore the anon read on lesson_skills';
  end if;

  perform set_config('request.jwt.claims', '{"role":"anon"}', false);
  begin
    perform rafiq.save_lesson_progress(
      (select id from rafiq.lessons where slug = 'p3-lesson-a-draft'),
      'device-rb-0001', 1, 1, true, 'result', '[]'::jsonb, null);
    v_err := 'none';
  exception when others then
    v_err := sqlerrm;
  end;
  if v_err <> 'none' then
    raise exception 'rollback still blocks draft progress (%)', v_err;
  end if;
end $$;
SQL

"${PSQL[@]}" -d rafiq -f "$ROOT/supabase/rollback/0016_down.sql" >/dev/null
"${PSQL[@]}" -d rafiq -f "$WORK/rollback_check_0016.sql"
for file in "$ROOT"/supabase/migrations/0016_*.sql; do
  "${PSQL[@]}" -d rafiq -f "$file" >/dev/null
done
cat > "$WORK/reapply_check_0016.sql" <<'SQL'
do $$
declare v_err text;
begin
  perform set_config('request.jwt.claims', '{"role":"anon"}', false);
  begin
    perform rafiq.save_lesson_progress(
      (select id from rafiq.lessons where slug = 'p3-lesson-a-draft'),
      'device-rb-0001', 1, 1, true, 'result', '[]'::jsonb, null);
    v_err := 'none';
  exception when others then
    v_err := sqlerrm;
  end;
  if v_err not like '%lesson_not_published%' then
    raise exception 're-applied 0016 does not block draft progress (%)', v_err;
  end if;
  if has_table_privilege('anon', 'rafiq.lesson_skills', 'SELECT') then
    raise exception 're-applied 0016 left lesson_skills readable by anon';
  end if;
end $$;
SQL
"${PSQL[@]}" -d rafiq -f "$WORK/reapply_check_0016.sql"
echo "rollback/0016_down.sql: passed"

# Rollback smoke: 0015_down restores the 0014 shape, and 0015 re-applies cleanly.
cat > "$WORK/rollback_check.sql" <<'SQL'
do $$
begin
  if has_table_privilege('authenticated', 'rafiq.student_attempts', 'INSERT') is not true then
    raise exception 'rollback did not restore the 0014 insert grant';
  end if;
  if to_regprocedure('rafiq.submit_student_answer(uuid,uuid,jsonb,int)') is not null then
    raise exception 'rollback left submit_student_answer in place';
  end if;
  if has_column_privilege('authenticated', 'rafiq.questions', 'answer', 'SELECT') is not true then
    raise exception 'rollback did not restore the 0014 answer column read';
  end if;
  raise notice 'ok: 0015_down restores the 0014 shape';
end $$;
SQL

"${PSQL[@]}" -d rafiq -f "$ROOT/supabase/rollback/0015_down.sql"
"${PSQL[@]}" -d rafiq -f "$WORK/rollback_check.sql"
"${PSQL[@]}" -d rafiq -f "$ROOT/supabase/migrations/0015_attempt_integrity.sql"
echo "rollback/0015_down.sql: passed"

# Rollback smoke: 0018_down removes only the rows 0018 created, restores the 0010 body and
# keeps the trigger 0010 installed; re-applying 0018 repairs the account again.
"${PSQL[@]}" -d rafiq <<'SQL'
do $$
begin
  execute 'alter table auth.users disable trigger on_auth_user_created';
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password,
                          email_confirmed_at, created_at, updated_at,
                          raw_app_meta_data, raw_user_meta_data,
                          is_sso_user, is_anonymous, deleted_at)
  values ('00000000-0000-0000-0000-000000000000', 'e5000000-0000-0000-0000-000000000001',
          'authenticated', 'authenticated', 'p5-rollback@rafiq.test', null, now(), now(), now(),
          '{}'::jsonb, '{"rafiq_role":"parent"}'::jsonb, false, false, null);
  execute 'alter table auth.users enable trigger on_auth_user_created';

  perform rafiq.provision_missing_accounts();
  if not exists (
    select 1 from rafiq.parent_accounts where auth_user_id = 'e5000000-0000-0000-0000-000000000001'
  ) then
    raise exception 'the repair did not create the pre-trigger account';
  end if;
end $$;
SQL

cat > "$WORK/rollback_check_0018.sql" <<'SQL'
do $$
declare
  v_repaired uuid := 'e5000000-0000-0000-0000-000000000001';
  v_fresh uuid := 'e5000000-0000-0000-0000-000000000002';
begin
  if to_regclass('rafiq.signup_repairs') is not null then
    raise exception 'rollback left rafiq.signup_repairs in place';
  end if;
  if to_regclass('rafiq.signup_health') is not null then
    raise exception 'rollback left rafiq.signup_health in place';
  end if;
  if to_regprocedure('rafiq.provision_missing_accounts()') is not null then
    raise exception 'rollback left provision_missing_accounts in place';
  end if;
  if to_regclass('rafiq.signup_provisioning_state') is not null then
    raise exception 'rollback left rafiq.signup_provisioning_state in place';
  end if;
  if not exists (
    select 1 from pg_trigger t
    join pg_class c on c.oid = t.tgrelid
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'auth' and c.relname = 'users'
      and t.tgname = 'on_auth_user_created' and t.tgenabled <> 'D'
  ) then
    raise exception 'rollback dropped a trigger that 0010 had installed';
  end if;
  if exists (select 1 from rafiq.parent_accounts where auth_user_id = v_repaired) then
    raise exception 'rollback kept the row that 0018 created';
  end if;

  insert into auth.users (instance_id, id, aud, role, email, encrypted_password,
                          email_confirmed_at, created_at, updated_at,
                          raw_app_meta_data, raw_user_meta_data,
                          is_sso_user, is_anonymous, deleted_at)
  values ('00000000-0000-0000-0000-000000000000', v_fresh,
          'authenticated', 'authenticated', 'p5-rollback-2@rafiq.test', null, now(), now(), now(),
          '{}'::jsonb, '{"rafiq_role":"parent"}'::jsonb, false, false, null);
  if not exists (select 1 from rafiq.parent_accounts where auth_user_id = v_fresh) then
    raise exception 'the restored 0010 body does not provision a parent row';
  end if;
  raise notice 'ok: 0018_down restores the 0010 shape';
end $$;
SQL

"${PSQL[@]}" -d rafiq -f "$ROOT/supabase/rollback/0018_down.sql"
"${PSQL[@]}" -d rafiq -f "$WORK/rollback_check_0018.sql"
"${PSQL[@]}" -d rafiq -f "$ROOT/supabase/migrations/0018_signup_provisioning.sql" >/dev/null

cat > "$WORK/reapply_check_0018.sql" <<'SQL'
do $$
begin
  if to_regclass('rafiq.signup_health') is null then
    raise exception 're-applied 0018 left no signup_health view';
  end if;
  if to_regclass('rafiq.signup_repairs') is null then
    raise exception 're-applied 0018 left no signup_repairs table';
  end if;
  if not exists (
    select 1 from rafiq.parent_accounts where auth_user_id = 'e5000000-0000-0000-0000-000000000001'
  ) then
    raise exception 're-applied 0018 did not repair the account it had removed';
  end if;
  if not exists (
    select 1 from pg_trigger t
    join pg_class c on c.oid = t.tgrelid
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'auth' and c.relname = 'users'
      and t.tgname = 'on_auth_user_created' and t.tgenabled <> 'D'
  ) then
    raise exception 're-applied 0018 left the trigger missing';
  end if;
  raise notice 'ok: 0018 re-applies and repairs again';
end $$;
SQL
"${PSQL[@]}" -d rafiq -f "$WORK/reapply_check_0018.sql"
echo "rollback/0018_down.sql: passed"

cat > "$WORK/rollback_check_0019.sql" <<'SQL'
do $$
begin
  if to_regprocedure('rafiq.set_child_level(uuid, uuid)') is not null then
    raise exception 'rollback left set_child_level in place';
  end if;
  if to_regprocedure('rafiq.child_level_options()') is not null then
    raise exception 'rollback left child_level_options in place';
  end if;
  if not has_function_privilege('authenticated', 'rafiq.add_child(text, uuid)', 'execute') then
    raise exception 'rollback dropped the add_child grant';
  end if;
  raise notice 'ok: 0019_down drops the new functions and keeps add_child';
end $$;
SQL

"${PSQL[@]}" -d rafiq -f "$ROOT/supabase/rollback/0019_down.sql"
"${PSQL[@]}" -d rafiq -f "$WORK/rollback_check_0019.sql"
"${PSQL[@]}" -d rafiq -f "$ROOT/supabase/migrations/0019_child_level.sql" >/dev/null

cat > "$WORK/reapply_check_0019.sql" <<'SQL'
do $$
begin
  if to_regprocedure('rafiq.set_child_level(uuid, uuid)') is null then
    raise exception 're-applied 0019 left no set_child_level';
  end if;
  if to_regprocedure('rafiq.child_level_options()') is null then
    raise exception 're-applied 0019 left no child_level_options';
  end if;
  if has_function_privilege('anon', 'rafiq.child_level_options()', 'execute') then
    raise exception 're-applied 0019 exposed child_level_options to anon';
  end if;
  raise notice 'ok: 0019 re-applies with the same grants';
end $$;
SQL
"${PSQL[@]}" -d rafiq -f "$WORK/reapply_check_0019.sql"
echo "rollback/0019_down.sql: passed"

# 0022 smoke: the rollback drops the five functions and changes no row, so the
# child keeps her standing code and her linked login; re-applying restores the
# code login.
"${PSQL[@]}" -d rafiq -f "$ROOT/supabase/rollback/0022_down.sql"

cat > "$WORK/rollback_check_0022.sql" <<'SQL'
do $$
declare v_linked uuid;
begin
  if to_regprocedure('rafiq.student_code_claim(text)') is not null then
    raise exception '0022_down left student_code_claim behind';
  end if;
  if to_regprocedure('rafiq.child_access_code(uuid)') is not null then
    raise exception '0022_down left child_access_code behind';
  end if;

  select s.auth_user_id into v_linked
  from rafiq.student_accounts s
  where s.id = 'c9000000-0000-0000-0000-0000000000c1';

  if v_linked is null then
    raise exception '0022_down unlinked a child that had logged in';
  end if;
  raise notice 'ok: 0022_down drops the functions and keeps the rows';
end $$;
SQL
"${PSQL[@]}" -d rafiq -f "$WORK/rollback_check_0022.sql"

"${PSQL[@]}" -d rafiq -f "$ROOT/supabase/migrations/0022_student_code_login.sql" >/dev/null

cat > "$WORK/reapply_check_0022.sql" <<'SQL'
do $$
declare v_claim jsonb;
begin
  if to_regprocedure('rafiq.student_code_claim(text)') is null then
    raise exception '0022 did not re-apply';
  end if;
  if has_function_privilege('authenticated', 'rafiq.student_code_claim(text)', 'execute') then
    raise exception 're-applied 0022 exposed student_code_claim to authenticated';
  end if;

  v_claim := rafiq.student_code_claim('P9BBBBBB');
  if v_claim ->> 'ok' is distinct from 'true' then
    raise exception 're-applied 0022 cannot claim a known code (%)', v_claim;
  end if;
  raise notice 'ok: 0022 re-applies with the same grants';
end $$;
SQL
"${PSQL[@]}" -d rafiq -f "$WORK/reapply_check_0022.sql"
echo "rollback/0022_down.sql: passed"

# 0023 rollback: the three public functions go, every linked row and the audit log stay.
"${PSQL[@]}" -d rafiq -f "$ROOT/supabase/rollback/0023_down.sql"

cat > "$WORK/rollback_check_0023.sql" <<'SQL'
do $$
begin
  if to_regprocedure('rafiq.admin_orphan_accounts()') is not null then
    raise exception '0023_down kept admin_orphan_accounts';
  end if;
  if to_regprocedure('rafiq.admin_link_orphan_account(uuid, text, text, uuid, uuid)') is not null then
    raise exception '0023_down kept admin_link_orphan_account';
  end if;
  if to_regprocedure('rafiq.claim_platform_account(text, text, uuid)') is not null then
    raise exception '0023_down kept claim_platform_account';
  end if;
  if to_regprocedure('rafiq.orphan_insert_account(uuid, text, text, text, uuid, uuid, text)') is not null then
    raise exception '0023_down kept an internal helper';
  end if;
  if not exists (
    select 1 from rafiq.student_accounts
    where auth_user_id = 'ca000000-0000-0000-0000-0000000000b2'
  ) then
    raise exception '0023_down removed a linked student row';
  end if;
  if (select count(*) from rafiq.orphan_links) < 4 then
    raise exception '0023_down removed the audit log rows';
  end if;
  raise notice 'ok: 0023_down drops the functions and keeps the rows';
end $$;
SQL
"${PSQL[@]}" -d rafiq -f "$WORK/rollback_check_0023.sql"

"${PSQL[@]}" -d rafiq -f "$ROOT/supabase/migrations/0023_orphan_accounts.sql" >/dev/null

cat > "$WORK/reapply_check_0023.sql" <<'SQL'
do $$
begin
  if to_regprocedure('rafiq.admin_orphan_accounts()') is null
     or to_regprocedure('rafiq.admin_link_orphan_account(uuid, text, text, uuid, uuid)') is null
     or to_regprocedure('rafiq.claim_platform_account(text, text, uuid)') is null then
    raise exception '0023 did not re-apply';
  end if;
  if has_function_privilege('anon', 'rafiq.claim_platform_account(text, text, uuid)', 'execute') then
    raise exception 're-applied 0023 exposed claim_platform_account to anon';
  end if;
  raise notice 'ok: 0023 re-applies with the same grants';
end $$;
SQL
"${PSQL[@]}" -d rafiq -f "$WORK/reapply_check_0023.sql"
echo "rollback/0023_down.sql: passed"

# 0021 rests on the 0020 ladder: it seeds subjects onto those levels, so its
# rollback has to run before 0020's. It removes exactly what 0021 created and
# leaves the year with the two demo subjects and three themed units it started with.
cat > "$WORK/rollback_check_0021.sql" <<'SQL'
do $$
declare
  v_year uuid;
  v_subjects integer;
  v_units integer;
begin
  select l.year_id into v_year
  from rafiq.units u
  join rafiq.subjects s on s.id = u.subject_id
  join rafiq.levels l on l.id = s.level_id
  where u.title = 'الوحدة 3 · الأعداد والعمليات'
  limit 1;

  if exists (
    select 1 from information_schema.columns
    where table_schema = 'rafiq' and table_name = 'units' and column_name = 'entry'
  ) then
    raise exception 'rollback left units.entry in place';
  end if;
  if to_regclass('rafiq.curriculum_seed_log') is not null then
    raise exception 'rollback left curriculum_seed_log in place';
  end if;
  if exists (select 1 from rafiq.lessons where slug = 'rafiq-fatiha-n1-s1') then
    raise exception 'rollback kept the demo lesson';
  end if;

  select count(*) into v_subjects
  from rafiq.subjects s join rafiq.levels l on l.id = s.level_id
  where l.year_id = v_year;
  if v_subjects <> 2 then
    raise exception 'rollback left % subjects in the seeded year, expected the 2 that were there', v_subjects;
  end if;

  select count(*) into v_units
  from rafiq.units u
  join rafiq.subjects s on s.id = u.subject_id
  join rafiq.levels l on l.id = s.level_id
  where l.year_id = v_year;
  if v_units <> 3 then
    raise exception 'rollback left % units in the seeded year, expected the 3 themed ones', v_units;
  end if;

  if not exists (
    select 1
    from rafiq.units u
    join rafiq.subjects s on s.id = u.subject_id
    where s.name = 'الرياضيات' and u.title = 'الوحدة 3 · الأعداد والعمليات'
  ) then
    raise exception 'rollback removed a themed unit that was already there';
  end if;

  raise notice 'ok: 0021_down removes only what 0021 created';
end $$;
SQL

"${PSQL[@]}" -d rafiq -f "$ROOT/supabase/rollback/0021_down.sql"
"${PSQL[@]}" -d rafiq -f "$WORK/rollback_check_0021.sql"
echo "rollback/0021_down.sql: passed"

# 0020 smoke: the rollback restores the demo rows and removes the ladder, and a
# re-apply absorbs the trailing-space first-year row Staging carried.
"${PSQL[@]}" -d rafiq -f "$ROOT/supabase/rollback/0020_down.sql"

cat > "$WORK/rollback_check_0020.sql" <<'SQL'
do $$
declare
  v_year uuid;
  v_left integer;
begin
  select year_id into v_year from rafiq.levels where name = 'الثالث ابتدائي' limit 1;

  if v_year is null then
    raise exception 'rollback did not restore الثالث ابتدائي';
  end if;
  if not exists (
    select 1 from rafiq.levels
    where year_id = v_year and name = 'الرابع ابتدائي' and sort = 2
  ) then
    raise exception 'rollback did not restore الرابع ابتدائي and its sort';
  end if;

  select count(*) into v_left
  from rafiq.levels
  where name in ('السنة الثانية ابتدائي', 'السنة الأولى إعدادي', 'الجذع المشترك');
  if v_left <> 0 then
    raise exception 'rollback left % seeded levels behind', v_left;
  end if;

  if to_regclass('rafiq.level_seed_log') is not null then
    raise exception 'rollback left the seed log behind';
  end if;
  raise notice 'ok: 0020_down restores the demo levels and drops the ladder';
end $$;
SQL
"${PSQL[@]}" -d rafiq -f "$WORK/rollback_check_0020.sql"
echo "rollback/0020_down.sql: passed"

# The live row 0020 had to absorb: a hand-made first-year level with a trailing
# space and sort 0, sitting in the year 0001 seeds.
"${PSQL[@]}" -d rafiq -c "insert into rafiq.levels (year_id, cycle_id, name, stage, sort, active)
  select y.id, c.id, 'مستوى الأولى ابتدائي ', c.stage, 0, true
  from rafiq.academic_years y
  join rafiq.cycles c on c.code = 'primary'
  where y.name = '2025 / 2026'"

"${PSQL[@]}" -d rafiq -f "$ROOT/supabase/migrations/0020_official_levels.sql" >/dev/null

cat > "$WORK/reapply_check_0020.sql" <<'SQL'
do $$
declare
  v_year uuid;
  v_id uuid;
  v_sort integer;
  v_stage text;
  v_count integer;
  v_log integer;
  v_years integer;
begin
  select id into v_year from rafiq.academic_years where name = '2025 / 2026';

  select count(*) into v_count
  from rafiq.levels
  where year_id = v_year
    and name in ('السنة الأولى ابتدائي (التحضيري)', 'السنة الثانية ابتدائي', 'السنة الثالثة ابتدائي',
                 'السنة الرابعة ابتدائي', 'السنة الخامسة ابتدائي', 'السنة السادسة ابتدائي',
                 'السنة الأولى إعدادي', 'السنة الثانية إعدادي', 'السنة الثالثة إعدادي',
                 'الجذع المشترك', 'السنة الأولى باكالوريا', 'السنة الثانية باكالوريا');
  if v_count <> 12 then
    raise exception 're-applied 0020 left % official levels, expected 12', v_count;
  end if;

  select l.id, l.sort, l.stage into v_id, v_sort, v_stage
  from rafiq.levels l
  where l.year_id = v_year and l.name = 'السنة الأولى ابتدائي (التحضيري)';

  if v_id is null then
    raise exception 're-applied 0020 did not rename the trailing-space first-year row';
  end if;
  if v_sort <> 1 or v_stage <> 'ابتدائي' then
    raise exception 'first-year level has sort % and stage %, expected 1 / ابتدائي', v_sort, v_stage;
  end if;
  if exists (
    select 1 from rafiq.levels where year_id = v_year and trim(name) = 'مستوى الأولى ابتدائي'
  ) then
    raise exception 'the trailing-space legacy row is still there';
  end if;

  select count(*) into v_log from rafiq.level_seed_log where migration = '0020';
  select count(*) into v_years from rafiq.academic_years where active;
  if v_log <> 12 * v_years then
    raise exception 're-applied 0020 logged % rows for % active years, expected 12 each', v_log, v_years;
  end if;
  raise notice 'ok: 0020 re-applies and absorbs the trailing-space row';
end $$;
SQL
"${PSQL[@]}" -d rafiq -f "$WORK/reapply_check_0020.sql"

# A second run must add and rename nothing.
"${PSQL[@]}" -d rafiq -f "$ROOT/supabase/migrations/0020_official_levels.sql" >/dev/null

cat > "$WORK/idempotent_check_0020.sql" <<'SQL'
do $$
declare
  v_count integer;
  v_log integer;
  v_years integer;
begin
  select count(*) into v_count
  from rafiq.levels
  where year_id = (select id from rafiq.academic_years where name = '2025 / 2026')
    and name in ('السنة الأولى ابتدائي (التحضيري)', 'السنة الثانية ابتدائي', 'السنة الثالثة ابتدائي',
                 'السنة الرابعة ابتدائي', 'السنة الخامسة ابتدائي', 'السنة السادسة ابتدائي',
                 'السنة الأولى إعدادي', 'السنة الثانية إعدادي', 'السنة الثالثة إعدادي',
                 'الجذع المشترك', 'السنة الأولى باكالوريا', 'السنة الثانية باكالوريا');

  select count(*) into v_log from rafiq.level_seed_log where migration = '0020';
  select count(*) into v_years from rafiq.academic_years where active;

  if v_count <> 12 then
    raise exception 'second 0020 run left % official levels, expected 12', v_count;
  end if;
  if v_log <> 12 * v_years then
    raise exception 'second 0020 run logged % rows, expected %', v_log, 12 * v_years;
  end if;
  raise notice 'ok: a second 0020 run adds and renames nothing';
end $$;
SQL
"${PSQL[@]}" -d rafiq -f "$WORK/idempotent_check_0020.sql"
echo "migration/0020_official_levels.sql: re-applies idempotently"

# 0021 sits on the 0020 ladder, so its down ran before 0020's (see above). Here it
# re-applies on the rebuilt ladder: same counts, and a second run adds nothing.
"${PSQL[@]}" -d rafiq -f "$ROOT/supabase/migrations/0021_units_entries.sql" >/dev/null

cat > "$WORK/reapply_check_0021.sql" <<'SQL'
do $$
declare
  v_year uuid;
  v_count integer;
  v_lesson uuid;
begin
  select l.year_id into v_year
  from rafiq.units u
  join rafiq.subjects s on s.id = u.subject_id
  join rafiq.levels l on l.id = s.level_id
  where u.title = 'الوحدة 3 · الأعداد والعمليات'
  limit 1;

  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'rafiq' and table_name = 'units' and column_name = 'entry'
  ) then
    raise exception 're-applied 0021 left units.entry missing';
  end if;

  select count(*) into v_count
  from rafiq.subjects s join rafiq.levels l on l.id = s.level_id
  where l.year_id = v_year;
  if v_count <> 53 then
    raise exception 're-applied 0021 gives % subjects, expected 53', v_count;
  end if;

  select count(*) into v_count
  from rafiq.units u
  join rafiq.subjects s on s.id = u.subject_id
  join rafiq.levels l on l.id = s.level_id
  where l.year_id = v_year;
  if v_count <> 462 then
    raise exception 're-applied 0021 gives % unit rows, expected 462', v_count;
  end if;

  select l.id into v_lesson from rafiq.lessons l where l.slug = 'rafiq-fatiha-n1-s1';
  if v_lesson is null then
    raise exception 're-applied 0021 did not restore the demo lesson';
  end if;

  if not exists (
    select 1
    from rafiq.lessons l
    join rafiq.units u on u.id = l.unit_id
    join rafiq.subjects s on s.id = u.subject_id
    join rafiq.levels lv on lv.id = s.level_id
    where l.id = v_lesson
      and l.status = 'published'
      and u.title = 'الوحدة 1'
      and u.entry = 'التزكية'
      and s.name = 'التربية الإسلامية'
      and lv.name = 'السنة الأولى ابتدائي (التحضيري)'
  ) then
    raise exception 'the restored demo lesson is not under السنة الأولى · التربية الإسلامية · الوحدة 1 (التزكية)';
  end if;

  if not exists (select 1 from rafiq.published_lessons where id = v_lesson) then
    raise exception 'the restored demo lesson is invisible in published_lessons';
  end if;

  if (select count(*) from rafiq.questions where lesson_id = v_lesson and status = 'approved') <> 5 then
    raise exception 'the restored demo lesson does not carry its five approved questions';
  end if;

  if has_table_privilege('anon', 'rafiq.curriculum_seed_log', 'select') then
    raise exception 'the seed log is readable by anon';
  end if;

  raise notice 'ok: 0021 re-applies with the same ladder and demo lesson';
end $$;
SQL
"${PSQL[@]}" -d rafiq -f "$WORK/reapply_check_0021.sql"

"${PSQL[@]}" -d rafiq -f "$ROOT/supabase/migrations/0021_units_entries.sql" >/dev/null

cat > "$WORK/idempotent_check_0021.sql" <<'SQL'
do $$
declare
  v_year uuid;
  v_count integer;
begin
  select l.year_id into v_year
  from rafiq.units u
  join rafiq.subjects s on s.id = u.subject_id
  join rafiq.levels l on l.id = s.level_id
  where u.title = 'الوحدة 3 · الأعداد والعمليات'
  limit 1;

  select count(*) into v_count
  from rafiq.subjects s join rafiq.levels l on l.id = s.level_id
  where l.year_id = v_year;
  if v_count <> 53 then
    raise exception 'second 0021 run gives % subjects, expected 53', v_count;
  end if;

  select count(*) into v_count
  from rafiq.units u
  join rafiq.subjects s on s.id = u.subject_id
  join rafiq.levels l on l.id = s.level_id
  where l.year_id = v_year;
  if v_count <> 462 then
    raise exception 'second 0021 run gives % unit rows, expected 462', v_count;
  end if;

  if exists (
    select 1
    from rafiq.units u
    join rafiq.subjects s on s.id = u.subject_id
    group by s.id, u.title, u.entry
    having count(*) > 1
  ) then
    raise exception 'second 0021 run duplicated a unit row';
  end if;

  if (select count(*) from rafiq.lessons where slug = 'rafiq-fatiha-n1-s1') <> 1 then
    raise exception 'second 0021 run duplicated the demo lesson';
  end if;

  raise notice 'ok: a second 0021 run adds nothing';
end $$;
SQL
"${PSQL[@]}" -d rafiq -f "$WORK/idempotent_check_0021.sql"
echo "migration/0021_units_entries.sql: re-applies idempotently"


# Rollback smoke: 0024_down drops the editorial plan and its guard; 0024 re-applies.
cat > "$WORK/rollback_check_0024.sql" <<'SQL'
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'rafiq' and table_name = 'lessons' and column_name = 'plan'
  ) then
    raise exception 'rollback left lessons.plan in place';
  end if;
  if exists (select 1 from pg_constraint where conname = 'lessons_plan_is_object') then
    raise exception 'rollback left the plan shape guard in place';
  end if;
  raise notice 'ok: 0024_down removes the editorial plan';
end $$;
SQL
"${PSQL[@]}" -d rafiq -f "$ROOT/supabase/rollback/0024_down.sql"
"${PSQL[@]}" -d rafiq -f "$WORK/rollback_check_0024.sql"
"${PSQL[@]}" -d rafiq -f "$ROOT/supabase/migrations/0024_lesson_plan.sql"
echo "rollback/0024_down.sql: passed"

# Rollback smoke: 0025_down drops the next-lesson lookup; 0025 re-applies.
cat > "$WORK/rollback_check_0025.sql" <<'SQL'
do $$
begin
  if to_regprocedure('rafiq.child_next_lesson(uuid)') is not null then
    raise exception 'rollback left child_next_lesson in place';
  end if;
  raise notice 'ok: 0025_down removes the next-lesson lookup';
end $$;
SQL
"${PSQL[@]}" -d rafiq -f "$ROOT/supabase/rollback/0025_down.sql"
"${PSQL[@]}" -d rafiq -f "$WORK/rollback_check_0025.sql"
"${PSQL[@]}" -d rafiq -f "$ROOT/supabase/migrations/0025_child_next_lesson.sql"
echo "rollback/0025_down.sql: passed"
