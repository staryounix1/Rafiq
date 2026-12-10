---
name: rafiq-next-frontend
description: Build or change Rafiq's Next.js 15 (App Router, static export) parent/teacher/student screens — RTL Arabic UI, design tokens, states and responsive checks.
status: active
enabled: true
owner_role: frontend
based_on: [nextjs-app, frontend-design]
version: 1.0.0
---

# Rafiq Next.js frontend

## When to use
Any change to `app/(parent)/`, `app/(teacher)/`, `app/(student)/`, `app/(auth)/`,
`components/` (except `components/admin/` → use `rafiq-admin-panel`),
`lib/nav.ts`, `lib/app-config.tsx`, `lib/content/`, `lib/experience/`,
`tailwind.config.ts`, `postcss.config.js`, `tsconfig.json`, `next.config.ts`,
`public/`, `app/globals.css`, `app/layout.tsx`.

Do **not** use for: database schema or queries (`rafiq-supabase-rls`), the Super
Admin panel (`rafiq-admin-panel`), the lesson engine internals
(`rafiq-lesson-experience`), version bumps/APK (`rafiq-release-android`).

## Role boundary (from `.mlai/team/manifest.json`)
- May write: `app/`, `components/`, `lib/nav.ts`, `lib/app-config.tsx`,
  `lib/content/`, `lib/experience/`, `tailwind.config.ts`, `next.config.ts`,
  `public/`, `postcss.config.js`, `tsconfig.json`.
- Never write: `lib/supabase.ts`, `lib/admin/`, `lib/data.ts`,
  `supabase/migrations/` (data role), `package.json`, `android/`,
  `capacitor.config.ts`, `package-lock.json`, `dist/` (release role),
  `.mlai/audits/` (auditor), `.mlai/team/` + `AGENTS.md` (planner),
  `.mlai/skills/` (user-owned).
- `next.config.ts` is owned here, but the export strategy itself is a planner
  decision: do not flip `output`, `trailingSlash` or image settings silently.
- A page that needs a new column, policy or RPC stops and hands the data part to
  the data role; do not widen a policy from the UI.

## Project facts to respect
- Next 15 App Router, React 19, Tailwind 3. `next.config.ts` sets
  `output: "export"`, `trailingSlash: true`, `images: { unoptimized: true }`.
  So: no route handlers that need a server, no `cookies()`/`headers()`, no
  `next/image` optimisation, no runtime-only APIs. Data goes straight from the
  client to Supabase through the anon/publishable key plus RLS.
- `trailingSlash: true` means compare `usePathname()` values **with** the trailing
  slash; a `/admin/gate/` vs `/admin/gate` mismatch has already caused a stuck
  gate once.
- RTL Arabic: `<html lang="ar" dir="rtl">`; every user-facing string is Arabic;
  identifiers stay English. Test that icon order, chevrons and progress bars are
  not mirrored wrongly.
- Fonts: `Readex_Pro` (display) and `Tajawal` (sans) are loaded in
  `app/layout.tsx`. `tailwind.config.ts` also references `var(--font-plex)` for
  `font-mono` but that font is not loaded — do not use `font-mono` unless you
  register it on purpose.
- Tokens (do not invent hex values): `ink`, `muted`, `outline`, `line`, `surface`
  (`low/mid/high`), `brand` (+ `soft/mid/tint`), `coral`, `amber`, `success`,
  `danger`. Type scale in use is 12–13 px meta, 14–15 px body, 18–24 px titles.
- Shared classes in `app/globals.css`: `.app-shell` (max 440 px phone shell),
  `.card`, `.card-flat`, `.btn` + `.btn-primary/-secondary/-coral/-soft/-ghost/-sm`,
  `.field`, `.label`, `.chip`, `.section-title`, `.meta`, `.link-more`,
  `.icon-bubble`, `.segmented`. `:focus-visible` is already defined globally;
  never remove it.
- There is no dark theme. Do not add one unless the planner asks.

## Steps
1. Read `.mlai/team/manifest.json` and confirm the request is inside the
   `frontend` paths. If not, stop and hand it to the owning role.
2. Read the page you will touch plus its layout and the components it renders.
   Reuse `.card`, `.btn`, `.chip`, `.segmented` and `components/icon.tsx`; do not
   add a parallel design system or a new icon library.
3. Write the five-line design brief in the task: audience, the one job of the
   screen, mood in three words, direction, the one memorable element.
4. Implement server components by default; add `"use client"` only to the
   interactive leaf (forms, tabs, the lesson engine).
5. Cover every state: loading (skeleton, not a layout shift), empty (with a next
   action), error (with retry), success. Optimistic updates on writes, with the
   server value winning after refresh.
6. Touch targets ≥ 44 px (`.btn` already is); group controls; keep body lines at
   60–75 characters; tabular numerals for figures.
7. Verify (see Checks), then report the route and what changed.

## Checks (all must pass, report real output)
- `npx tsc --noEmit` → exit 0.
- `npm run build` → static export succeeds into `out/` (catches any server-only
  API that broke the export).
- Preview + browser at 390 px and 1280 px: no horizontal scroll, no clipped
  Arabic text, no overlap, contrast of body text ≥ 4.5:1, one clear focal point.
- RTL sanity: the primary action sits on the expected side, numbers and dates
  read correctly.

## Acceptance criteria
- Only owned paths changed; `git status` shows no edit under data/release paths.
- Arabic copy is specific to Rafiq (no lorem ipsum, no generic "مرحبا بك").
- Tokens only; no new raw hex values or ad-hoc font sizes.
- Both widths checked in the browser; findings stated plainly, including any
  that remain.

## Limits
- Never "fix" a failing check by weakening a policy, hiding an error or removing
  a feature.
- No new dependency without the user's approval; `package-lock.json` must stay
  consistent (it is a release-owned file).
- Do not push, tag or publish from this skill.
