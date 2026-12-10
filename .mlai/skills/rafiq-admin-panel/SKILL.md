---
name: rafiq-admin-panel
description: Work on Rafiq's hidden Super Admin panel (app/admin, 31 routes) — gate and session rules, the resource-page pattern, admin UI kit, audit and permission boundaries.
status: active
enabled: true
owner_role: frontend
co_owner_role: data
based_on: [nextjs-app, frontend-design, security-appsec]
version: 1.0.0
---

# Rafiq Super Admin panel

## When to use
Anything under `app/admin/**`, `lib/admin/**`, or the admin-only pieces of
`components/admin/**`, plus admin-only tables/RPCs in `supabase/migrations/`.
Includes the secret gate, dashboard, content, users, teacher platform,
notifications, settings, security, audit, analytics and releases screens.

Do **not** use for: parent/teacher/student screens (`rafiq-next-frontend`), RLS
design in general (`rafiq-supabase-rls`), the learner lesson flow
(`rafiq-lesson-experience`), shipping the APK (`rafiq-release-android`).

## Role boundary (from `.mlai/team/manifest.json`)
This skill is **split**; state which side each change belongs to.
- `frontend` may write: `app/admin/**`, `components/admin/**`.
- `data` may write: `lib/admin/**` (including `lib/admin/auth.tsx` and
  `lib/admin/use-options.ts`), `supabase/migrations/**`.
- SQL objects the panel calls (`rafiq.is_super_admin`, `rafiq.publish_lesson`,
  `rafiq.restore_lesson_version`, `rafiq.log_login_attempt`) are not files; they
  belong to the data role's migrations.
- Neither may write the other's paths in the same change without the owner
  doing it. release owns `package.json` (version field only), `android/` (the
  Gradle version fields only), `capacitor.config.ts`, `package-lock.json` (the
  top-level version field only) and `dist/`; planner owns `AGENTS.md`,
  `.mlai/team/`, `README.md`, `docs/`, `.mlai/CONVENTIONS.md`, `.mlai/learned/`,
  `.gitignore` and `.env.example`; the auditor owns `.mlai/audits/`; the reviewer
  writes nothing; `.mlai/skills/` is user-owned and no role edits it.

## Project facts to respect
- The panel is hidden from normal surfaces: `components/volume-gate.tsx` listens
  for five volume-up presses inside 4 s (`PRESSES_REQUIRED = 5`,
  `WINDOW_MS = 4000`), native only, then routes to `/admin/gate/`.
- `app/admin/gate/page.tsx` is a three-step gate: Supabase
  `signInWithPassword` → profile check (`is_super_admin` **and** `active`) →
  forced first-login password change; every attempt is logged through
  `rafiq.log_login_attempt`, and logging must never block the gate.
- `lib/admin/auth.tsx` (`AdminProvider`, `useAdmin`) is the single source of
  admin session state; `app/admin/layout.tsx` hides the admin shell on the gate
  path. Compare paths **with** the trailing slash (`trailingSlash: true`) —
  `/admin/gate/` ≠ `/admin/gate` has already produced a dead gate button.
- Obscurity is not security. Real access control is Supabase Auth + RLS via
  `rafiq.is_super_admin()`; never put a password or bypass in the bundle, never
  add a "dev override", and never expose the service-role key.
- The list/edit screens are built on `components/admin/resource-page.tsx`
  (`Props`: `table`, `title`, `sub`, `singular`, `columns`, `fields`, `order`,
  `searchKeys`, `filter`, `addLabel`, `emptyDesc`, `head`, `onChanged`). Reuse it
  rather than writing another CRUD loop.
- The UI kit is `components/admin/ui.tsx`: `PageHead`, `Panel`, `StatusPill`,
  `Btn`, `Field`, `inputClass`, `Toggle`, `Modal`, `EmptyState`, `Notice`,
  `Spinner`, `Confirm`, `useSavedFlash`. No second kit, no new component library.
- Admin tables in use include `academic_years`, `levels`, `subjects`, `units`,
  `lessons`, `lesson_versions`, `questions`, `profiles`, `parent_accounts`,
  `student_accounts`, `teacher_accounts`, `roles`, `account_reports`,
  `support_tickets`, `teacher_classes`, `class_attendance`,
  `teacher_assessments`, `teacher_reports`, `notification_templates`,
  `notifications`, `notification_deliveries`, `plans`, `rewards_catalog`,
  `app_versions`, `changelog_entries`, `maintenance_messages`. Each is
  RLS-protected with admin-only write policies.
- Publishing/restoring content goes through the `publish_lesson` /
  `restore_lesson_version` RPCs so versions and the audit log stay intact.
- All copy is Arabic RTL; destructive actions use `Confirm`; long operations show
  `Spinner` and a `Notice` on failure.

## Steps
1. Read `manifest.json` and decide the owning role for each file you will touch.
2. Read `components/admin/resource-page.tsx`, `ui.tsx`, `lib/admin/auth.tsx` and
   the page you are changing before editing.
3. If a new table column or policy is required, stop the UI work, state the
   data requirement, and let the data role land `supabase/migrations/000N_…`
   plus the client helper first.
4. Build with the existing kit: `PageHead` + `Panel` + `ResourcePage`, states
   (loading skeleton, empty with next action, error with retry, saved flash).
5. Every admin write is explicit and reversible where possible; deleting needs
   `Confirm` with the item name.
6. Check RLS assumptions in the query, not in the component: if the UI hides a
   row, the policy must also deny it.
7. Verify (see Checks) and name the route in the report.

## Checks
- `npx tsc --noEmit` → exit 0.
- `npm run build` → static export succeeds.
- Browser at 390 px and 1280 px on the touched route, signed in through the gate:
  table overflow scrolls inside its panel (no page-level sideways scroll),
  Arabic text is not clipped, focus ring visible, contrast ≥ 4.5:1.
- Negative test: an account that is not `is_super_admin`, or `active = false`,
  cannot reach admin data (gate refuses and queries return nothing).
- Report which records you created or changed on the live project, named as
  tests.

## Acceptance criteria
- Only the owning role's paths changed; the split is stated in the report.
- No credential, password default or service key added to source.
- One gate path, one session source (`lib/admin/auth.tsx`), one UI kit.
- Every new admin action has loading, empty, error and success states.
- Admin-only data still returns nothing without `is_super_admin()`.

## Limits
- Do not apply Supabase changes, publish, or push from this skill.
- Do not weaken RLS to make an admin screen simpler.
- Do not touch `.mlai/skills/`, `.mlai/team/` or `.mlai/audits/`.
