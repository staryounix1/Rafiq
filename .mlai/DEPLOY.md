# Rafiq — deploy and release

## Web preview
- `npm run build` → static export in `out/` (92 routes). The managed preview serves it.
- Build with the Supabase URL in the environment: `NEXT_PUBLIC_SUPABASE_URL="$STAGING_SUPABASE_URL" npm run build`. `.env.local` holds the literal placeholder `{{vault.STAGING_SUPABASE_URL}}`, which a plain build bundles into `out/` and the APK; check with `grep -rl '{{vault' out/` (must be empty).
- `rm -rf .next` also removes the `next/font` cache, so the next build downloads Readex Pro from Google Fonts again. That download fails intermittently (`next/font` TypeError: Cannot read properties of null (reading '1')`, or "Build failed because of webpack errors"); rerunning the same build succeeds. Do not edit `app/layout.tsx` or the font setup for it.
- `next build` fails with `no direct app page entry found for /parent/login` while the dev server shares `.next`. Stop the dev server (preview), clear `.next`, build, then restart the preview.

## Android APK
1. `npm run build`
2. `npx cap sync android`
3. `cd android && GRADLE_OPTS="-Duser.home=/vercel/sandbox" ANDROID_USER_HOME=/vercel/sandbox/.android ./gradlew assembleRelease --no-daemon`

Step 3 needs those two variables: Java's `user.home` resolves to `/home/runner`, which is
read-only here, so Gradle fails with `/home/runner/.android: Read-only file system`.

Output: `android/app/build/outputs/apk/release/app-release.apk`, signed with the Rafiq
keystore (CN=Rafiq, SHA-256 `817cb10a8a1bb3f327d8273e287115df51574e7970f6fd1fa37eeff749a6519f`).
Check it with `/vercel/sandbox/android-sdk/build-tools/35.0.0/apksigner verify --print-certs`
and `/vercel/sandbox/android-sdk/build-tools/35.0.0/aapt dump badging` (versionCode/Name).

Version lives in two places and must stay in step: `package.json` (`version`),
`android/app/build.gradle` (`versionCode` + `versionName`) and the root entry of
`package-lock.json`.

## GitHub release
`gh` is not installed. Create the release and upload the asset with `curl` and
`$GITHUB_TOKEN`: `POST api.github.com/repos/staryounix1/Rafiq/releases`, then
`POST uploads.github.com/repos/staryounix1/Rafiq/releases/<id>/assets?name=<file>.apk`.
Then download the asset again and compare its SHA-256 with the local file.

## Database
Migrations are **not** applied automatically. `supabase/migrations/0001–0021` and
`supabase/rollback/` are applied by hand after approval; verify locally first with
`bash supabase/tests/run_local.sh` (throwaway PostgreSQL, 176 assertions).

## Preview routes (design only, fixture data)
`/junior-preview`, `/explorer-preview?screen=home|lessons|station|quiz|profile`,
`/demo-preview`. They ship in the static export; keep them labelled as previews.
