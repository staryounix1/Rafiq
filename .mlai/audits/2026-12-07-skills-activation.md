# Audit — skill activation and first test run

- Date: 2026-12-07
- Manifest: 2.2.0
- Scope: enable the five skills and prove each one works on a real, read-only task
- Not in scope: app code edits, dependency installs, database changes, APK build, secret access

## Activation

| Skill | owner_role | co_owner_role | front matter | registry |
|---|---|---|---|---|
| rafiq-next-frontend | frontend | — | active / enabled | enabled |
| rafiq-supabase-rls | data | — | active / enabled | enabled |
| rafiq-admin-panel | frontend | data | active / enabled | enabled |
| rafiq-lesson-experience | frontend | data | active / enabled | enabled |
| rafiq-release-android | release | — | active / enabled | enabled |

`skill_registry`: owner `user`, `roles_may_write` `[]`, `writable_by_skills` false — unchanged by the activation.

## Test runs (read-only)

| # | Skill | Task | Evidence | Result |
|---|---|---|---|---|
| 1 | rafiq-next-frontend | Render `/parent/reports/`, `/parent/children/`, `/student/lessons/`, `/parent/notifications/` at 390 and 1280 | browser check: horizontal overflow false, clipped text 0, overlaps 0, low contrast 0 on each viewport | pass |
| 2 | rafiq-supabase-rls | Audit migrations `0001–0008` for RLS, policy pairs, definer hygiene | 8 files, 38 tables, 38 with RLS (10 literal + 2 `foreach` loops), 28 `create policy` / 28 `drop policy if exists` | pass, 2 defects found |
| 3 | rafiq-admin-panel | Unauthenticated `/admin/` must not leak data; gate reachable | rendered «جلسة إدارية مطلوبة»; click «شاشة التحقق» → gate form; 31 routes; `PRESSES_REQUIRED=5`, `WINDOW_MS=4000` | pass |
| 4 | rafiq-lesson-experience | Nine-stage engine, defaults and save path | 9 `StageKey` values in `lib/experience/settings.ts`; `saveOnce` guard at `components/experience/lesson-experience.tsx:235`; save via `rafiq.save_lesson_progress` (`lib/experience/progress.ts:75`) | pass |
| 5 | rafiq-release-android | Version lockstep without touching signing material | `package.json` 1.4.0, `build.gradle` versionName 1.4.0 / versionCode 5, `package-lock.json` 1.3.0; no keystore or `.properties` contents read | pass, 1 drift found |

## Findings

1. `supabase/migrations/0001_admin_content.sql:173` — `rafiq.log_admin_action()` is `security definer` with no `revoke all … from public`; default PUBLIC execute stays. Trigger-only, low impact, but outside the skill's own rule.
2. `supabase/migrations/0005_admin_general_ops.sql` — `rafiq.actor_email()` is `security definer` with no revoke/grant; callable by `anon`, returns only the caller's email.
3. Release drift — `package-lock.json` top-level version 1.3.0 while `package.json`/Gradle are 1.4.0. The new step 2 in `rafiq-release-android` would catch this.
4. `rafiq.teacher_id_for` revoked and never granted: correct by design (internal helper called from definer functions), not a defect.

## Review

Independent reviewer (read-only pass): first verdict **BLOCK** on `rafiq-lesson-experience:79` (data role told to edit frontend-owned `lib/experience/settings.ts`), plus two minor wording conflicts. After the fix (split ownership in step 3, "including" in admin-panel, lockfile wording in release step 1) the reviewer returned **APPROVE**, with no new contradictions.

## Verification commands

- `npx tsc --noEmit` → 0
- ownership scan: 170 tracked files, 0 unowned, 0 multi-owner
- unbacked path claims in skills: none
- `git status`: no trackable app file modified (`app/`, `components/`, `lib/`, `supabase/`, `android/`)

## Notes

- The Next preview cannot reach the configured Supabase host from this sandbox (network allowlist), so screens rendered from the offline cache/seed layer. This is an environment limit, not an app defect.
- No secret, keystore, `.properties` or env value was opened, copied or printed.
