---
name: rafiq-lesson-experience
description: Change Rafiq's nine-stage interactive lesson engine — stage rules, grading, retries, scoring, saved progress and the admin experience settings that drive them.
status: active
enabled: true
owner_role: frontend
co_owner_role: data
based_on: [frontend-design, qa-automation, nextjs-app]
version: 1.0.0
---

# Rafiq lesson experience

## When to use
`components/experience/lesson-experience.tsx`, `lib/experience/settings.ts`,
`lib/experience/progress.ts`, `app/(student)/student/lessons/**`,
`app/(parent)/parent/lessons/**`, and the related questions/experience tables.
Also the admin settings screen `app/admin/experience/page.tsx` (as UI only).

Do **not** use for: general page styling (`rafiq-next-frontend`), RLS/policy work
on `lesson_experience`/`lesson_progress` (`rafiq-supabase-rls`), the rest of the
admin panel (`rafiq-admin-panel`), APK releases (`rafiq-release-android`).

## Role boundary (from `.mlai/team/manifest.json`)
- `frontend` may write: `components/experience/**`, `lib/experience/**`,
  `app/(student)/**`, `app/(parent)/**`, `app/admin/experience/**`.
- `data` may write: `lib/supabase.ts`, `lib/admin/**`, `supabase/migrations/**`.
- SQL objects used here are not files: `rafiq.save_lesson_progress`,
  `rafiq.lesson_progress_for`, `rafiq.log_usage` live in the data role's
  migrations, and the learner reads `rafiq.lesson_experience_public`, a view.
- Neither writes the other's side. The reviewer writes nothing; release owns
  `package.json`, `android/`, `capacitor.config.ts`, `package-lock.json`,
  `dist/`; nobody edits `.mlai/skills/` (user-owned) or `.mlai/audits/`.

## Project facts to respect
- One engine, two entry points: the student route
  `app/(student)/student/lessons/experience/page.tsx` and the parent preview
  `app/(parent)/parent/lessons/experience/page.tsx` both render
  `LessonExperience({ lessonId, lesson, back, title })`.
- Nine persisted stage keys, in order (`lib/experience/settings.ts`):
  `explain` (عرض الشرح), `examples` (الأمثلة التوضيحية), `practice` (أسئلة
  التجربة), `answer` (استقبال الإجابة), `feedback` (التصحيح), `explain_error`
  (شرح سبب الخطأ), `retry` (محاولة جديدة), `final_test` (الاختبار النهائي),
  `result` (النتيجة والتقدم).
- Rules come from the database, not from constants in the component:
  `ExperienceSettings` = `lesson_id`, `stages` (enabled flags + order),
  `question_count`, `question_types`, `difficulties`, `max_attempts`,
  `feedback_timing` (`immediate` | `after_stage` | `after_lesson`),
  `show_hints`, `points_correct`, `points_attempt_penalty`, `pass_percent`,
  `gate.require_correct_to_advance`, `gate.require_attempt_before_next`,
  `encouragement`.
- Always run settings through `normalizeExperience(row)`: a missing row or an
  unknown stage key must fall back to `defaultExperience`, never crash. Unknown
  stages are dropped; order follows the stored array.
- Grading (`normalizeText` / `grade`): comparisons are Arabic-normalised and
  case-insensitive, MCQ accepts the option text **or** its index, multi-answer
  questions accept any listed candidate, short answers compare normalised text.
  Do not loosen grading to make a test pass; do not add fuzzy matching.
- Scoring: `points_correct` per correct answer, `points_attempt_penalty` applied
  per extra attempt, pass at `pass_percent`. Keep the formula in one place.
- Progress identity is the student key in `localStorage`
  (`rafiq.student.key`, `rafiq.student.name`, via `studentKey()` /
  `rememberStudent()`); persistence goes through the RPCs
  `rafiq.save_lesson_progress` and `rafiq.lesson_progress_for`
  (`lib/experience/progress.ts`), usage through `rafiq.log_usage`. The engine
  saves once per run (`saveOnce` ref) and must tolerate a failed save: show a
  retry, never lose the finished run.
- Learner content is read from `rafiq.lesson_experience_public` (a view), not
  from base tables, so RLS on `lesson_experience` stays admin-only.
- The whole flow is behind the feature flag `interactive_lessons`
  (`useFeatureFlag` from `lib/app-config.tsx`). Keep the non-interactive fallback
  working.
- Native app runs offline-first: the lesson renders from what was fetched; a
  network failure mid-lesson must not blank the screen.

## Steps
1. Confirm role ownership for every file in the change.
2. Read `lesson-experience.tsx` end to end (it is one state machine) and
   `lib/experience/settings.ts` before editing; do not add a parallel state path.
3. If a rule needs a new field, it is two owners' work, in this order: the data
   role adds the column + `default` in a migration; then the frontend role adds
   the `normalizeExperience` fallback in `lib/experience/settings.ts` and the UI
   reads it. Never one role editing the other's file.
4. Implement the stage change so that: disabled stages are skipped, the order is
   the stored order, `require_correct_to_advance` blocks advance, and
   `feedback_timing` decides when the verdict appears.
5. Keep Arabic copy specific and encouraging; error explanation names the
   mistake, the retry keeps the same question and the user's typed answer.
6. Handle every state: loading skeleton, no questions, fetch error with retry,
   save error with retry, finished result.
7. Verify on the route as a learner, then on the parent preview.

## Checks
- `npx tsc --noEmit` → exit 0.
- `npm run build` → static export succeeds.
- Browser run at 390 px: complete a lesson from start to result with a deliberate
  wrong answer — confirm the error explanation appears, retry is allowed up to
  `max_attempts`, the score matches `points_correct` − penalties, and the saved
  progress survives a reload.
- Register the progress row created through `rafiq.save_lesson_progress` as a
  test record in the report; that is a write through the anon RPC, not a schema
  change (see Limits).
- Rule check: turn off one stage in `/admin/experience` (or a fixture) and confirm
  the learner flow skips it.

## Acceptance criteria
- No rule hard-coded that `ExperienceSettings` already carries.
- A missing/partial settings row still produces a working lesson.
- Grading, attempts and scoring match the configured values; the report shows the
  numbers used.
- Save failure is visible and retryable; a successful save is confirmed.
- Both entry points behave the same; feature-flag off still works.

## Limits
- Do not apply Supabase changes or edit migrations from this skill.
- Do not remove the non-interactive lesson fallback or the parent preview.
- Do not weaken grading, raise `max_attempts` or lower `pass_percent` to get a
  green run.
