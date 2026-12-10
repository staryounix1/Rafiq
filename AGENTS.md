# AGENTS.md — Rafiq (رفيق)

Guidance for any AI agent working in this repository. Project-specific facts only.

## What this is

Arabic (RTL) education app for parents, teachers and students, with a separate
Super Admin control panel. Stack: Next.js 15 App Router + React 19 + Tailwind 3,
`output: "export"` (static export to `out/`), packaged for Android with Capacitor
(`ai.ml.rafiq`, signing key in `android/app/build.gradle`), data in Supabase
(project `rafiq`, migrations in `supabase/migrations/`).

## Commands

- Type check: `npx tsc --noEmit`
- Build (static export): `npm run build` → `out/`
- Dev server: use the managed preview, not a manual `next dev`.
- APK: build `out/`, `npx cap sync android`, then Gradle assemble; sign with the
  existing Rafiq keystore. Never regenerate the keystore.

## Layout

- `app/(parent)`, `app/(teacher)`, `app/(student)` — the three platforms.
- `app/admin/*` + `components/admin/*` — Super Admin panel (31 routes).
- `lib/data.ts` — fixture data still read by some screens.
- `lib/admin/*`, `lib/supabase.ts` — data access.
- `components/platform/`, `components/experience/` — shared shells and the
  interactive lesson engine.

## Rules (mandatory)

- Read the files you change; use Edit/Write, never `sed -i` or scripted rewrites.
- Do not remove existing features or files when adding new ones.
- Do not reinstall dependencies; `package-lock.json` must stay consistent.
- Static export: no server-only APIs in `app/` (no `cookies()`, no route handlers
  that need a server) unless the export config is changed deliberately.
- UI work is not done until it is rendered in the browser at 390px and 1280px and
  checked for overflow, clipped text, overlap and contrast (`.mlai/CONVENTIONS.md`).
- Stop servers and background commands you started before finishing.
- Secrets live in `.env.local` / the Vault; never print or commit them.
- Write user-facing strings in Arabic; keep code identifiers in English.

## Team

The orchestration system lives in `.mlai/team/`. Read
`.mlai/team/manifest.json` for roles, path ownership, workflow and acceptance
gates. Six roles, each owning its paths exclusively:

| Role | File | Owns (writes) |
|---|---|---|
| `planner` | `.mlai/team/agents/planner.md` | `AGENTS.md`, `.mlai/team/`, `README.md`, `docs/`, `.mlai/CONVENTIONS.md`, `.mlai/learned/`, `.gitignore`, `.env.example` |
| `frontend` | `.mlai/team/agents/frontend.md` | `app/`, `components/`, `lib/auth/`, `tailwind.config.ts`, `lib/nav.ts`, `lib/app-config.tsx`, `lib/content/`, `lib/experience/`, `next.config.ts`, `public/`, `postcss.config.js`, `tsconfig.json` |
| `data` | `.mlai/team/agents/data.md` | `lib/supabase.ts`, `lib/admin/`, `lib/data.ts`, `supabase/migrations/` — and the `rafiq` SQL functions/views through them |
| `reviewer` | `.mlai/team/agents/reviewer.md` | nothing — reviews and blocks |
| `release` | `.mlai/team/agents/release.md` | `package.json` (version only), `android/` (Gradle version fields only), `capacitor.config.ts`, `package-lock.json` (by approval), `dist/` |
| `auditor` | `.mlai/team/agents/auditor.md` | `.mlai/audits/` only |

`.mlai/skills/` is user-owned: no role writes it, and every skill stays disabled
until the user enables it.


Two specialisms ship as reference material, not as roles: security
(`.mlai/team/specialisms/security.md`) and QA
(`.mlai/team/specialisms/qa.md`). The auditor loads both.

Workflow: brief (planner) → build (frontend | data) → self-check (owner) →
audit (auditor) → review (reviewer: approve or block) → release (release, only
after both sign-offs). The reviewer writes nothing; the release role never
reviews its own work. `.mlai/audits/` belongs to the auditor alone.
