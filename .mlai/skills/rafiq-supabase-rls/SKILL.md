---
name: rafiq-supabase-rls
description: Change Rafiq's Supabase schema safely — a new migration, RLS policy pair, security-definer RPC, audit trigger and a real read/write verification.
status: active
enabled: true
owner_role: data
based_on: [supabase, database-performance]
version: 1.0.0
---

# Rafiq Supabase & RLS

## When to use
Any schema or data-access change: `supabase/migrations/**`, `lib/supabase.ts`,
`lib/admin/**`, `lib/data.ts`. Includes adding a table, a column, a policy, a
view or an RPC used by the app.

Do **not** use for: screen layout (`rafiq-next-frontend`), admin list/detail
screens (`rafiq-admin-panel`), lesson-flow rules the learner sees
(`rafiq-lesson-experience`), APK/build changes (`rafiq-release-android`).

## Role boundary (from `.mlai/team/manifest.json`)
- May write: `lib/supabase.ts`, `lib/admin/`, `lib/data.ts`,
  `supabase/migrations/`.
- Owned SQL objects (not files): the `rafiq` schema functions and views —
  `rafiq.is_super_admin`, `rafiq.save_lesson_progress`,
  `rafiq.lesson_progress_for`, `rafiq.log_usage`, `rafiq.publish_lesson`,
  `rafiq.restore_lesson_version`, `rafiq.log_admin_action`,
  `rafiq.log_login_attempt`, `rafiq.admin_dashboard`, `rafiq.create_backup`,
  `rafiq.restore_backup`; views `rafiq.lesson_experience_public`,
  `rafiq.published_lessons`, `rafiq.platform_notifications`. They are defined in
  `supabase/migrations/` and changed by a migration, never by editing the live
  database by hand.
- Never write: `app/`, `components/`, `lib/content/`, `lib/experience/`,
  `tailwind.config.ts` (frontend), `package.json`, `android/`,
  `capacitor.config.ts`, `package-lock.json`, `dist/` (release),
  `.mlai/audits/` (auditor), `.mlai/team/` (planner), `.mlai/skills/` (user-owned).
- The UI team consumes what this role ships; a policy that returns fewer rows
  must be announced, not silently compensated for in a page.

## Project facts to respect
- Client: `lib/supabase.ts` creates `@supabase/supabase-js` with
  `db: { schema: "rafiq" }` and the **anon/publishable** key. Everything the app
  reads is therefore filtered by RLS — client-side filtering is never access
  control.
- Migrations are ordered files `supabase/migrations/000N_name.sql`
  (currently `0001`–`0008`). Next file is `0009_…`. Never edit an applied
  migration; add a new one. Prefer `if not exists` / `create or replace` so a
  re-run is safe.
- Admin authority is the helper `rafiq.is_super_admin()` (security definer,
  checks `profiles.is_super_admin and profiles.active`). Every admin policy uses
  it; do not invent a second admin check.
- Policy pattern already in the repo: a `*_read` policy `for select to anon,
  authenticated` gated on `published`/`active` `or rafiq.is_super_admin()`, and a
  `*_write` policy `for all to authenticated using (rafiq.is_super_admin())
  with check (rafiq.is_super_admin())`. Use `drop policy if exists` before
  creating so re-runs stay clean.
- RPCs are `security definer` with `set search_path = rafiq, public`, validate
  arguments, and are closed down with
  `revoke all on function … from public;` then an explicit
  `grant execute … to authenticated;` (or `anon` only where the learner flow
  truly needs it, e.g. `rafiq.save_lesson_progress`, `rafiq.lesson_progress_for`).
- Learner-facing data is exposed through views such as
  `rafiq.lesson_experience_public`, not by opening the base table.
- Publishing and restoring lessons go through `rafiq.publish_lesson` /
  `rafiq.restore_lesson_version`, which snapshot into `lesson_versions` and
  write the audit trail. Do not edit those tables directly from the UI.
- Every writable table gets `alter table … enable row level security;`. A table
  without RLS is a security defect, not a shortcut.
- The service-role key never appears in `app/` or any `NEXT_PUBLIC_*` variable.

## Steps
1. Read `.mlai/team/manifest.json`; confirm the request is a data-path change.
2. Read the existing migration that owns the table and the page/query that reads
   it, so the new policy matches real filters.
3. Create `supabase/migrations/000N_<what>.sql` (next free number). One logical
   change per file; `begin`/`commit` is not used here — keep statements
   independently safe.
4. Write, in this order: table/column change → constraints and indexes →
   `enable row level security` → `drop policy if exists` + `create policy` pairs
   → view/RPC with `security definer`, `search_path`, validation, `revoke`/
   `grant` → audit trigger when the table is admin-editable.
5. Index the columns the app filters or orders by; avoid a sequential scan on
   `profiles`, `notifications` and `lesson_progress`.
6. Update the client helper only in `lib/supabase.ts` / `lib/admin/`.
7. Verify (see Checks). Applying to a live Supabase project is a separate,
   approved step — never run it inside a build task.

## Checks
- `npx tsc --noEmit` → exit 0 (client types still line up).
- Review the SQL by reading it back: every `create table` has matching RLS, every
  `create policy` has a `drop policy if exists`, every function has
  `revoke … from public` and an explicit `grant execute`.
- Live verification (needs the `data` owner and an approved apply step):
  sign in as the admin, insert/update a row, read it back; then confirm an anon
  session sees only published rows and cannot write.
- State explicitly which statements were applied and which were only written.

## Acceptance criteria
- New migration only; no previously applied file edited.
- RLS enabled and policy pair present for every table touched.
- No `security definer` function without `set search_path`.
- The app never gains a path that reads admin data without `is_super_admin()`.
- Applied changes listed row-by-row in the report, including anything that had
  to be created or changed on the live project.

## Limits
- Do not apply migrations, change the live project, rotate keys or run
  destructive SQL without the user's explicit approval of that exact step.
- Do not copy `.env.local` values anywhere, and never print a key.
- A migration that needs a data backfill says so and is split from the schema
  change.
