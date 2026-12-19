GearBunny
GearBunny is part of the Go Bunnies family.

A personal gear, maintenance, and activity companion.

Choose shortcuts under Settings or Plan → Your apps. The selected ride app
opens from night-before preparation and the Go session; shortcuts open the
other service and do not read its data. Custom shortcuts require an HTTPS URL.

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

The web app is plain HTML, CSS, and JavaScript with no runtime package
dependencies. For source-only development, run from the repository root:

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open `http://localhost:8000/`. Use localhost rather than opening `index.html`
directly so the service worker and offline support can run.

For a production-equivalent preview with security headers, use Node.js 24:

```sh
npm ci
npm run build
npm run preview
```

Open `http://127.0.0.1:8765/`. The build copies only public application assets
to `dist/`; it does not bundle, minify, change branding, or migrate user data.
It fingerprints the complete public payload and gives the generated HTML and
worker matching asset/cache versions. Identical inputs produce identical output;
changed assets invalidate the offline shell. Do not edit or commit `dist/`.
Rebuild after source changes. The preview server binds only to loopback, serves
`dist/`, applies `_headers`, and deliberately returns 404 for missing assets.

## Validation

Run the bundled checks with Node.js:

```sh
npm test
npm run test:build
```

The offline suite also runs `tests/consolidated-core.spec.cjs` for shared
cryptography and data behavior. The supplied release boundaries and remaining
device checks are documented in `CONSOLIDATED_REVIEW_NOTES_2026-12-12e.md`.

The PR workflow also runs the fixed test inventory, an npm dependency audit,
and Chromium accessibility, responsive-layout, and service-worker offline
checks against the built artifact with its CSP enforced. To run these locally
with Node.js 24:

```sh
npm ci
npm audit --audit-level=moderate
node --check sw.js
node tests/mandatory-inventory.cjs
npm run test:build
npx playwright install chromium
npx playwright test tests/browser.spec.cjs --forbid-only --reporter=./tests/mandatory-reporter.cjs
```

The browser checks cover 320/768/1440px layouts, onboarding, serious/critical
WCAG 2 A/AA and 2.1 A/AA findings on Shed/activity links/Settings in light/dark
mode, status and care behavior, keyboard dialog entry/trapping/exit, HTTP
security/update headers, all shell scripts/styles, all manifest icons, offline
reload and a new-page offline launch at the manifest start URL with saved data,
and offline GPX/link intake
through the POST share target. Worker replacement checks
that obsolete app caches are removed while pending shares, unrelated cache
contents (including caches sharing the `gearbunny-` prefix), local records,
and encrypted wallet records/configuration remain intact. Activation snapshots
use a same-origin non-app document so forecast/reminder saves cannot race the
byte-for-byte comparisons; a delayed-forecast regression guards that isolation.
These are automated Chromium checks, not the physical-device and
assistive-technology release matrix. GitHub branch protection must separately
require the workflow's `web` and Android `android` checks.

## Android debug review

See [README-ANDROID.md](README-ANDROID.md) for the reproducible Capacitor build,
native integrations, security boundaries, and remaining device gates. The
Android workflow uses Temurin JDK 21 and SDK 36, runs lint and native unit tests,
and retains a debug APK for seven days. A separate main/manual job can build a
signed release APK; it does not publish to a store, deploy, or merge.

## Hosting

Publish the application files at the root of an HTTPS origin. The manifest,
service worker, and share target use root-relative URLs, so hosting under a
subdirectory requires path changes. There is no server-side application.

`_headers` supplies cache-control and security rules for hosts that support
that format; configure equivalent headers on other hosts.
The local Python server is for development and does not apply `_headers`.

### GitHub-connected Netlify setup (owner action after review)

No Netlify site, account connection, build hook, or deployment is created by
these changes. Review and approve the PR before connecting a site. Connecting
a Git repository in Netlify can initiate the first production build: do not
perform that step until deployment is explicitly approved. To retain manual
release control on an existing site, stop automatic builds in Netlify before
changing its connection/settings; a repository file cannot enforce that
account-level control.

When approved, connect `ERBROWNIII/GearBunny` using the Netlify GitHub
integration, set the production branch to `main`, and leave the base directory
at the repository root. `netlify.toml` specifies Node.js 24, `npm run build`,
and `dist` as the publish directory. Netlify installs the locked development
dependencies normally; no secrets, environment credentials, functions, or
client-side API keys are required for the build.

The build-ignore command cancels non-production builds (Deploy Previews and
branch deploys); it permits production builds. Also disable Deploy Previews
and branch deploys in the Netlify UI before connecting, including the first
build, and keep production builds stopped until release approval. Ignore
commands are a build optimization, not an authorization or release-approval
gate. No deployment command is included in npm scripts or GitHub Actions.

Serve at the root of one stable HTTPS origin with HTTPS enforced. Hash-based
routes do not need a catch-all SPA rewrite; adding one would turn missing
JavaScript and failed share-target requests into misleading HTML responses.
Keep `_headers` in the published output, including the existing CSP and the
no-cache rules for `/`, `/index.html`, `/sw.js`, and `/manifest.webmanifest`.
The manifest retains its existing identity, shortcuts, branding, and POST
share target. Installed clients handle `/share-target` in the worker; it is
not a backend endpoint for uninstalled clients.

After an explicitly approved deployment, verify real Netlify response
headers/MIME types, installability over HTTPS, offline restart, POST GPX/link
sharing, and an update from an existing installation on target devices.
Netlify-specific live responses and device checks cannot be certified by the
local preview. Preserve the existing device/Android release gates in the
review notes; this work does not certify an Android release.

The initial online visit must finish installing the worker before offline
use. The complete app shell and local records work offline; live weather,
street-map tiles, external apps/websites, and sending messages still need
their normal connectivity/platform support. Missing live data is not
invented. A failed worker registration reports that offline setup failed.
New shells install before activation, and activation cleans only old
`gearbunny-` caches containing both the cached app HTML and core script, not
other caches, wallet records, or pending shares. Revisit/reload
online after an update before relying on the new version offline.
Online HTML from a different build cannot overwrite the currently installed
offline HTML before that build's worker has installed its matching assets.

Use the same origin for upgrades and Netlify rollbacks. Preview URLs and
custom-domain changes have separate browser storage and PWA identities;
export an encrypted backup first. A rollback restores application files, not
browser data. Never clear site data as an upgrade step.

The app stores records locally in the browser. Export a backup before clearing
site data or switching devices. Third-party icon notices are in `LICENSES.txt`.
