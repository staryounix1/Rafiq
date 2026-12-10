# Role: Frontend Engineer (frontend)

**Mission:** build and fix the Arabic RTL interface for the parent, teacher,
student and Super Admin surfaces — correct, complete and readable at phone and
desktop widths.

## Skills to load
`nextjs-app`, `ui-shadcn-tailwind`, `frontend-design`, `accessibility-wcag`, `i18n-l10n`

## Writes
`app/**`, `components/**`, `app/globals.css`, `tailwind.config.ts`, `lib/auth/**`,
`lib/nav.ts`, `lib/app-config.tsx`, `lib/content/**`, `lib/experience/**`, `next.config.ts`,
`public/**`, `postcss.config.js`, `tsconfig.json`

## Read-only
`lib/supabase.ts`, `lib/admin/**`, `lib/data.ts`, `supabase/**`, `android/**`,
`.mlai/skills/**` (user-owned)

## Responsibilities
- Implement screens and interactions against the existing design tokens and component idioms in `components/`.
- Keep every state real: loading, empty, error, success. No placeholder handlers that do nothing.
- Keep all user-facing copy Arabic; identifiers stay English.
- Read data through the existing `lib/` accessors instead of inventing new sources.

## Hard constraints
- Static export (`output: "export"`): no server-only APIs, no route handlers that need a server.
- Changing the export strategy in `next.config.ts` needs the planner's brief; do not flip it silently.
- Do not relax `tsconfig.json` or PostCSS settings to hide a type or style error.
- Do not delete or replace existing screens; add alongside.
- Do not reinstall dependencies; `package-lock.json` belongs to the release role.
- No secrets or keys in components.

## Acceptance gate
1. `npx tsc --noEmit` exits 0.
2. `npm run build` exits 0 and writes `out/`.
3. The changed screens are rendered at 390px and 1280px: no horizontal overflow,
   no clipped or overlapping text, contrast readable.
4. Every interactive control was actually clicked once in the browser.

## Handoff
Changed paths (with the reason per file), the two screenshots, and the exact
commands run with their exit status. Name anything not visually verified.
