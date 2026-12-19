# Gear Bunny Android builds

Uses the existing main-branch 2026-12-12e application, not Garage Bunny's UI or
data model. The root web files, wallet encryption, storage keys, service worker,
branding, and existing tests are preserved. Android-only changes are staged into
ignored `dist/`; Capacitor generates ignored `android/` from locked dependencies
and reviewed `native/` overlays.

## Reproduce

Use Node **24.16.0**, **Temurin JDK 21**, Android compile platform **36**, build-tools
**36.0.0**, and Python 3. The target SDK remains **35** and the minimum supported
Android version is **7.0 (API 24)**. The GitHub Actions workflow installs these;
no local Android SDK is required to request a CI build.

```sh
npm ci
npm test
node tests/mandatory-inventory.cjs
npm run android:prepare
npm run test:android
npx playwright install chromium
npm run test:browser
cd android
./gradlew --no-daemon --console=plain lintDebug testDebugUnitTest assembleDebug
cd ..
python3 scripts/check-android-results.py
```

`.github/workflows/android.yml` runs on pull requests, main/development-branch
pushes, and manual dispatch. The existing Quality gates workflow still runs its
original browser, accessibility, offline, inventory, and audit gates. Android CI
also executes all existing offline/review and browser suites, with the original
mandatory browser reporter, plus a staged-wallet browser regression. Missing,
skipped, or failing mandatory native unit tests fail CI.
Lint warnings are errors; no lint baseline or test suppression is added.

Download **gearbunny-debug-N** from the successful Android workflow's artifacts:
it contains `app-debug.apk`. **gearbunny-android-reports-N** holds lint/test
reports. Both expire after seven days. Only Gradle's disposable debug signing
is used in the debug job, which does not receive signing secrets. Its application
ID is `app.gobunny.gearbunny.debug`, separate from the signed release app.
Fresh CI debug keys are not stable upgrade keys; back up synthetic records
before replacing a review install.

## Signed builds for testers

After a successful Android workflow run on `main`, download the
**gearbunny-release-N** artifact and install `app-release.apk`. These artifacts
expire after 30 days. Later builds signed with the same upload key and a higher
version number can update the release app in place and keep its records.
Back up records before updating. The debug app is separate; its records do not
automatically move to the release app. A different signing key cannot update
the installed app.

The separate release job runs after the debug checks pass, on pushes to `main`
or manual runs targeting `main`, never on pull requests. It skips when signing
secrets are missing. It uses the run number as the Android version code and
publishes the signing certificate's public SHA-256 and SHA-1 fingerprints in
the job summary. Re-running the same workflow run keeps the same version
number; use a new run for an update. The key is held in a temporary file during
the build and removed afterward. Restrict who can change and run workflows
that access repository signing secrets. No store upload, deployment, merge,
or device install is performed by the workflow.

## Native integrations

- Official Capacitor 7 App, Filesystem, Share, Geolocation, and LocalNotifications
  plugins, behind `src/native.mjs`. No Garage Bunny drive, Bluetooth, overlay,
  notification-listener, or dash services are copied into Gear Bunny.
- Foreground, on-demand location/check-ins and cancellable GPS watches. No
  background-location or foreground-service permission is requested: screen-off
  activity tracking is not promised.
- Existing Race Wallet/group-event notification scheduling/cancellation uses its
  existing stable IDs and generic private-document messages. Notification
  permissions are requested when enabled, not on launch. Reminders are inexact;
  no exact-alarm permission is requested. Existing ordinary gear reminders
  remain foreground-only.
- System share sheet for explicit text/files; private cache access is restricted
  to `gb-share/`. Only selected files enter that cache, with five-minute deletion
  and startup cleanup. Recipients can retain explicit shares; decrypted documents
  shared outside the app are no longer protected by the wallet.
- Storage Access Framework (`ACTION_CREATE_DOCUMENT`) saves exports/backups
  directly to the user-selected provider, without a plaintext app-cache copy.
  Cancellation rejects the save; errors are visible. Exports are bounded to 32 MB;
  larger exports fail explicitly and require a future streaming implementation.
- Photo captures use only the app's internal `cache/gb-camera/`, with a grant for
  the selected capture URI only, revoked on return. Captures expire after five
  minutes, with cleanup on startup. The FileProvider exposes only `gb-camera/`
  and explicit `gb-share/` cache files: **no external Pictures/storage root**.
  Other photo/document inputs continue through Android's system file picker.
- Text/GPX incoming shares reuse the existing importer without automatic
  persistence; only content-provider GPX streams up to 2 MB are accepted.
  Android file inputs retain system picker/camera-intent handling, without broad
  storage or camera permissions.
- Back-button handling, notification-tap route validation, the existing 30-second
  wallet background grace period (with native monotonic elapsed-time checks on
  resume, so suspended JavaScript cannot extend it and brief file-picker visits
  preserve their form), `FLAG_SECURE` for the whole activity and
  recent-app screenshot protection on Android 13+. Android backup and device
  transfer are excluded; migration is explicitly user-owned.
- Existing `_headers` CSP is copied into staged HTML (except the unsupported
  meta `frame-ancestors` directive), with no-referrer. Mixed content/cleartext
  are disabled. APK assets bypass web service-worker registration to prevent
  stale caches shadowing an app update.

## Source, dependencies, and reference architecture

GearBunny baseline: `33bc49fe86944787ca0d7801cf69b125420f0ef9`.
GarageBunny architecture reference:
`254bd64a9af6294b9081b35f3dd3bcc8a0834527` (generated Capacitor project,
idempotent native overlays, plugin bridge, pinned CI, JDK 21/SDK 35).
GoBunniesShared standards:
`ca9dacc04421b644c5e74cc7ac7371f5b917d172` (incremental adoption, visible failures,
least privilege, regression inventory, explicit release evidence).

Capacitor core/Android/CLI are pinned to 7.6.11; plugin versions are pinned in
`package.json` and the lockfile. Gradle 8.14.9 has an official archive SHA-256;
the geolocation plugin uses Kotlin 2.1.21 consistently. The CLI's `tar` range is
overridden to patched 8.1.8 following GarageBunny's approach; project generation
is exercised in CI so CLI extraction compatibility is not merely assumed.
Android Gradle Plugin 8.13.2 supports the compile SDK required by the updated
AndroidX AppCompat 1.8.0, CoordinatorLayout 1.4.0, and SplashScreen 1.2.0.
Unused template resources are removed, while runtime name-resolved Cordova
configuration and notification artwork are explicitly retained. Legacy launcher
icons have distinct rounded/circular silhouettes; adaptive icons include themed
monochrome artwork. Native launcher/splash/notification resources are generated
from GearBunny's own icons, never GarageBunny assets. Workflow actions are pinned
by commit.

## Security and release boundaries

**These are review builds, not a production-certified wallet.** The
existing AES-GCM/PBKDF2 encrypted Race Wallet, encrypted backup format, legacy
unlock compatibility, idle/background timers, stale-decrypt protections, restore
rollback, attachment restrictions, generic notifications, and privacy fixes are
preserved. No storage migration or cryptographic rewrite is introduced.

The current 12e wallet is WebCrypto/passphrase based. It does **not** implement
GoBunniesShared's eventual native Keystore-backed, biometric/device-credential
wallet contract. WebAuthn PRF remains capability-dependent; no fallback is
advertised as native biometric encryption. Keystore/authenticated migration
requires a separate reviewed change with backup, verification, and rollback.
Do not use real identity, insurance, health, or registration documents in this
review build.

Before any production approval: verify Keystore/auth migration, screenshot and
recent-app blocking, file/camera/provider and PDF display behavior, selected-file
share cleanup/grants, notification permissions/replacement/reboot/quiet hours,
encrypted backup/restore (including wrong password and interrupted restore),
upgrade/data retention, and foreground GPS lifecycle on representative Samsung
phones and tablets. PDF iframe display depends on WebView support; explicit
Open file sharing is available but is not a certified private PDF viewer.
Run TalkBack, large text, switch/keyboard, portrait/landscape, contrast, reduced
motion, and performance checks. Browser mocks and unit tests do not certify
native device behavior.

The PWA and Android WebView are separate origins/sandboxes; records do not move
automatically. Transfer only through an explicitly selected encrypted backup.
Rollback this PR by removing the Android workflow/tooling/overlays; root PWA
records and source remain unchanged. Preserve backups before changing or
uninstalling any review app.
