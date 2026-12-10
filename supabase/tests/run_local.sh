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
  is_anonymous boolean default false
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
