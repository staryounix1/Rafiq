---
name: rafiq-release-android
description: Build, version, sign and publish the Rafiq Android APK (Capacitor + Gradle) after the auditor and reviewer sign off, without ever regenerating the keystore.
status: active
enabled: true
owner_role: release
based_on: [docs-technical-writing, secrets-and-env, ci-failure-fix]
version: 1.0.0
---

# Rafiq release & Android

## When to use
Version bumps, `npm run build` → `npx cap sync android` → Gradle `assembleRelease`,
copying the signed APK to `dist/`, verifying its signature and metadata, tagging
and publishing a GitHub release, and writing release notes.

Do **not** use for: feature or screen changes (`rafiq-next-frontend`), schema
work (`rafiq-supabase-rls`), admin panel work (`rafiq-admin-panel`), lesson-engine
rules (`rafiq-lesson-experience`). This skill ships what others built.

## Role boundary (from `.mlai/team/manifest.json`)
- May write: `package.json` (version field only), `android/**` (inside
  `android/app/build.gradle`: `versionCode` and `versionName` only),
  `capacitor.config.ts` (appId, appName, webDir and server settings only),
  `package-lock.json` (only with the user's approval of a dependency change),
  `dist/`.
- Never write: `app/`, `components/`, `lib/` (frontend/data), `supabase/` (data),
  `.mlai/audits/` (auditor), `.mlai/team/` + `AGENTS.md` (planner),
  `.mlai/skills/` (user-owned), the Gradle `signingConfigs` block, and never the
  reviewer's findings.
- Signing material is out of scope: never open, read, grep, print, copy, move or
  transmit `rafiq-release.jks`, `rafiq-keystore.properties`, `storePassword`,
  `keyPassword` or `keyAlias`; never pass a password on a command line; never
  regenerate, replace or "repair" the key. If it is missing, stop and report.
- The release role **never reviews its own work**: it starts only after the
  auditor and the reviewer have signed off, and never edits code to make a build
  pass — that returns the task to the owning role.

## Project facts to respect
- App id `ai.ml.rafiq`, name «رفيق», min SDK 23, compile/target SDK 35,
  `versionCode` and `versionName` live in `android/app/build.gradle`
  (currently `5` / `"1.4.0"`); `package.json` `version` must match.
- `next.config.ts` uses `output: "export"` + `trailingSlash: true`; Capacitor
  serves `out/`, so the build must be a clean static export.
- Signing: `android/app/build.gradle` reads `RAFIQ_KEYSTORE_PROPERTIES` or falls
  back to `/vercel/sandbox/rafiq-keystore.properties`, which points at
  `/vercel/sandbox/rafiq-release.jks`. The build may use it; the release agent
  must never open, read, grep, print, copy or transmit the keystore, the
  properties file or any password, and must never regenerate the key. Devices
  treat a different key as a different app, which breaks every update. The
  `signingConfigs` block is read-only; changing it is a security decision for
  the user, not a release step.
- `dist/` holds `rafiq-<version>.apk` for each release (currently 1.0.0–1.4.0)
  and is untracked; the APK is delivered, the repo holds the source.
- Toolchain available: JDK 21, Android SDK at
  `/vercel/sandbox/android-sdk` (build-tools 34.0.0 / 35.0.0 with `apksigner`,
  `aapt2`), Gradle wrapper in `android/gradlew`.
- Remote: `origin` = `https://github.com/staryounix1/Rafiq.git`, branch `main`.
  Releases are tags `vX.Y.Z` with the APK attached.
- A build writing into `.next` while the dev server runs has already bricked the
  preview once: stop the Next dev server (keep the managed preview) before
  `npm run build`, or build knowing the preview restarts.

## Steps
1. Preconditions: the auditor's report and the reviewer's approval exist for this
   change; type check and build are green; `package-lock.json` untouched except
   the top-level `version` field updated in step 2.
2. Decide the version: patch for fixes, minor for features. Update
   `package.json` `version`, the top-level `version` field in
   `package-lock.json` (that field only — no dependency, `packages` entry or
   `lockfileVersion` change), `versionName` and `versionCode + 1` in
   `android/app/build.gradle`. Keep them in lockstep; the tag matches.
3. Build the static export: `npm run build` (must exit 0).
4. Sync the web assets: `npx cap sync android`.
5. Assemble the signed APK:
   `cd android && ANDROID_HOME=/vercel/sandbox/android-sdk ./gradlew assembleRelease`
   (output `android/app/build/outputs/apk/release/app-release.apk`).
6. Verify before delivering:
   - `apksigner verify --print-certs` → the Rafiq certificate, `v1`/`v2` true.
   - `aapt2 dump badging` → `package: name='ai.ml.rafiq'`, `versionCode`,
     `versionName`, `minSdkVersion:'23'`, `targetSdkVersion:'35'`.
   - `sha256sum` of the APK, reported with its byte size.
   Copy it to `dist/rafiq-<version>.apk`.
7. Publish only with the user's explicit approval of that exact step: commit,
   tag `vX.Y.Z`, push `main` and the tag, create the GitHub release with the APK
   attached, and report the release URL and the direct download URL.
8. Write release notes in the repo's style (Arabic user-facing summary + what
   changed per area), from the actual commits — no invented items.

## Checks
- `npx tsc --noEmit` → exit 0 (recorded from this run, not carried over).
- `npm run build` → exit 0, `out/index.html` regenerated.
- Gradle `assembleRelease` → `BUILD SUCCESSFUL`.
- `apksigner verify` passes and names the Rafiq certificate.
- `aapt2 dump badging` shows the expected package, version and SDK levels.
- Install check on a real device/emulator: not possible headless — say so
  plainly instead of claiming it was tested.
- After publish: the release asset's size and SHA-256 match the local file.

## Acceptance criteria
- Signed with the existing Rafiq keystore; `versionCode` strictly increases.
- Version fields agree across `package.json`, `build.gradle` and the tag.
- `dist/rafiq-<version>.apk` exists with the reported hash.
- No secret, keystore or `.properties` file committed.
- Release notes match the commits; open problems from the reviewer are listed,
  not hidden.

## Limits
- Never open, read, print, copy, move or transmit the keystore, the properties
  file, `storePassword`, `keyPassword` or `keyAlias`; never pass a password on a
  command line; never regenerate, replace or "repair" the keystore; never sign
  with a debug key for a release artifact.
- Never push, tag or publish without the user's approval of that exact step.
- Never edit app code, migrations or tests to make the build pass; hand the
  failure back to the owning role.
- Keep the preview running; stop only the servers and background builds you
  started.
