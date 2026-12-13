GearBunny
GearBunny is part of the Go Bunnies family.

A personal gear, maintenance, and activity companion.

Development principles
Premium, accessible UX/UI
Standard, Plus, and Pro experiences
Secure Race Wallet
Local-first data ownership
Android-first development
Shared GoBunnies engineering standards
Comprehensive automated testing
No deployment without validation

## Running locally

The web app is plain HTML, CSS, and JavaScript with no build step or package
dependencies. From the repository root, run:

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open `http://localhost:8000/`. Use localhost rather than opening `index.html`
directly so the service worker and offline support can run.

## Validation

Run the bundled checks with Node.js:

```sh
node tests/run-offline.cjs && node tests/consolidated-ui-smoke.cjs .
```

The offline suite also runs `tests/consolidated-core.spec.cjs` for shared
cryptography and data behavior. The supplied release boundaries and remaining
device checks are documented in `CONSOLIDATED_REVIEW_NOTES_2026-12-12e.md`.

The PR workflow also runs the fixed test inventory, an npm dependency audit,
and Chromium accessibility, responsive-layout, and service-worker offline
checks. To run these locally with Node.js 24 and Python 3:

```sh
npm ci
npm audit --audit-level=moderate
node --check sw.js
node tests/mandatory-inventory.cjs
npx playwright install chromium
npx playwright test tests/browser.spec.cjs --forbid-only --reporter=./tests/mandatory-reporter.cjs
```

The browser checks cover onboarding and selected sample screens, not the
physical-device and assistive-technology release matrix.
GitHub branch protection must separately require the workflow's `web` and
Android `android` checks.

## Android debug review

See [README-ANDROID.md](README-ANDROID.md) for the reproducible Capacitor build,
native integrations, security boundaries, and remaining device gates.
The Android workflow uses Temurin JDK 21 and SDK 35, runs lint and native unit
tests, and retains a debug APK for seven days. It does not sign production
releases, publish, deploy, or merge.

## Hosting

Publish the application files at the root of an HTTPS origin. The manifest,
service worker, and share target use root-relative URLs, so hosting under a
subdirectory requires path changes. There is no server-side application.

`_headers` supplies cache-control and security rules for hosts that support
that format; configure equivalent headers on other hosts.
The local Python server is for development and does not apply `_headers`.

The app stores records locally in the browser. Export a backup before clearing
site data or switching devices. Third-party icon notices are in `LICENSES.txt`.
