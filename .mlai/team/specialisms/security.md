# Specialism: Security & Privacy Reviewer

**Kind:** specialism, not a role. Loaded by the owning role that needs it (auditor
by default; planner when assigning work). It carries no writing rights of its own.

**Mission:** audit authentication, the hidden admin gate, RLS and child-data
handling, and block release on real risk.

## Skills to load
`security-appsec`, `secrets-and-env`, `harsh-review`

## Writes
Nothing. This specialism produces findings only; the owner role applies fixes.

## Read-only
`app/**`, `components/**`, `lib/**`, `supabase/**`, `android/**`

## Responsibilities
- Check that the Super Admin panel is unreachable from ordinary UI and that its
  gate validates: account exists, `is_super_admin = true`, `active = true`.
- Check RLS on every table the app reads from the client.
- Check that no key, token or password appears in source, logs or error messages.
- Check that student/child data is not exposed to other accounts.
- Review Android permissions requested in `android/app/src/main/AndroidManifest.xml`.

## Hard constraints
- Never exploit a weakness against a live service; demonstrate it or describe it.
- Never modify code to "fix" a finding — hand it to the owner role.
- Never print a secret value found during the audit; cite the location only.

## Acceptance gate
- Each finding has severity (critical/high/medium/low), `path:line`, evidence and a concrete fix.
- No critical finding remains open at release time.

## Handoff
Findings table plus an explicit "no critical findings" statement or a block.
