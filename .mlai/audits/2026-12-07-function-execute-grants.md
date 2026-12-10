# Audit — function execute grants (1.4.0 lockfile alignment)

Date: 2026-12-07 · Auditor · scope: `package-lock.json`, new migration `0009_function_execute_grants.sql`

## Scope

Three defects were closed:

1. `package-lock.json` root version fields still said 1.3.0 while `package.json`
   (line 3) and `android/app/build.gradle:11` say 1.4.0.
2. `rafiq.actor_email()` (`supabase/migrations/0005_admin_general_ops.sql:196`)
   was `security definer` with the implicit `PUBLIC` execute grant, reachable by
   `anon` / `authenticated` through PostgREST.
3. `rafiq.log_admin_action()` (`supabase/migrations/0001_admin_content.sql:173`)
   was `security definer` with the implicit `PUBLIC` execute grant despite being
   trigger-only.

## Evidence

### Callers

- `rafiq.actor_email()`: called only inside `rafiq.save_app_setting`,
  `rafiq.restore_app_setting`, `rafiq.create_backup`, `rafiq.restore_backup` in
  `0005_admin_general_ops.sql` — all `security definer`, so they execute as the
  function owner. No `.rpc("actor_email")` in `app/`, `lib/`, `components/`.
- `rafiq.log_admin_action()`: appears only in
  `execute function rafiq.log_admin_action()` trigger definitions
  (`0005_admin_general_ops.sql:189` and the loop over audited tables). No client
  call.

### Privileges, before → after

| Function | Before | After |
|---|---|---|
| `rafiq.actor_email()` | PUBLIC execute (inherited by anon, authenticated, service_role) | revoked from public, anon, authenticated, service_role; owner keeps execute |
| `rafiq.log_admin_action()` | PUBLIC execute (inherited by anon, authenticated, service_role) | revoked from public, anon, authenticated, service_role; owner keeps execute |

No grant is added: no role needs a direct call.

### Verification on a throwaway cluster (PostgreSQL 15.20, socket only, no network)

- Applied `0009` to a schema that recreates both functions with their real
  signatures. Statements applied cleanly.
- `has_function_privilege` for `anon`, `authenticated`, `service_role` returns
  `false` for both functions after the migration.
- As `authenticated`: insert/update/delete on an audited table still fired the
  trigger (3 audit rows), and a `security definer` wrapper still called
  `actor_email()` successfully.
- Direct calls as `authenticated` fail with
  `permission denied for function actor_email` / `log_admin_action`.
- Cluster removed afterwards; nothing ran against the live database.

### Lockfile

`git diff package-lock.json` = 2 changed lines (top-level `version`,
`packages[""].version`). `jq` parses; `npm ls --depth=0` exits 0.

## Checks run (final state)

- `npx tsc --noEmit` → 0
- `npm run build` (static export) → 0
- Ownership/skills/SQL check: 6 roles, 5 skills enabled, 0 unowned paths,
  0 ownership overlaps, 0 skills writing outside their owner; 9 migrations,
  28 `create policy` = 28 `drop policy if exists`
- Browser: `/`, `/student/lessons/`, `/teacher/`, `/admin/` at phone/tablet/desktop
  — interactive, assert_text passed, no page errors, no horizontal scroll
- Not verified: live Supabase application of `0009` (not allowed in this task)

## Reviewer

Independent review returned `VERDICT: APPROVE`.

## Rollback

```sql
grant execute on function rafiq.actor_email() to public;
grant execute on function rafiq.log_admin_action() to public;
```

and `version` back to 1.3.0 in both lockfile root fields if needed.
