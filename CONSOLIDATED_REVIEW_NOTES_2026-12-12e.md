# Go Bunnies quality-gate review build · 2026-12-12e

## Status

**Quality-hardened review candidate. Not deployed. Do not replace the installed GarageBunny Android app yet.**

This build advances the 2026-12-12d GarageBunny PWA, GearBunny PWA, and GarageBunny Android/Capacitor source through the autonomous security, privacy, code-quality, offline, and regression work that can be completed without a signed Android environment or physical devices.

## 12e changes

### Quick Glove Box / Race Wallet

- Adds a focused **Show documents** presentation mode for an unlocked wallet.
- The presentation screen shows only the selected image or PDF, its type, and expiry; notes and other records stay hidden.
- Closing presentation mode immediately relocks the wallet.
- The selected document is deliberately hidden from browser printing to reduce accidental disclosure.
- Attachments are now restricted to PDF, JPEG, PNG, WebP, and GIF. HTML, SVG, and unverified data URLs are rejected.

### Automatic privacy protection

- Relocks the wallet after two minutes without activity.
- Relocks after 30 seconds in the background.
- Clears the in-memory key and decrypted records when the page exits.
- Wallet expiry notifications use generic language and never include a document title.
- Unlocking 12e reschedules existing native wallet reminders under the same stable IDs, replacing prior title-bearing reminders where the platform supports replacement.
- Removing a wallet record also cancels its native reminder.

### Cryptography and backup hardening

- New wallet and backup secrets require at least 12 characters; existing shorter 12d wallet passphrases and backup passwords remain usable for unlock and restore.
- Record and event identifiers now use cryptographically secure random bytes rather than `Math.random()`.
- Backup restore validates the format version, KDF name, cipher name, salt length, IV length, and an allowed PBKDF2 iteration range before decryption.
- PBKDF2 iteration count is read from the authenticated backup envelope within the supported range, preserving forward compatibility.
- Wrong-password, ciphertext-tamper, and unsupported-envelope rejection are covered by automated tests.

### Platform and web hardening

- Adds Netlify security headers for MIME sniffing, referrer suppression, clickjacking protection, same-origin opener/resource isolation, constrained permissions, and a restrictive application content security policy.
- Keeps geolocation and camera available only to the same origin; disables microphone, payment, and USB browser permissions.
- Corrects all-day expiry calendar export so `DTEND` is the day after `DTSTART`, as required by iCalendar semantics.
- Service-worker caches and all asset version references were advanced to 2026-12-12e.

## Automated verification completed

### GarageBunny Android/Capacitor source

- **53 checks passed, 0 failed.**
- JavaScript and inline script parsing.
- Manifest, JSON, XML, Capacitor configuration, native Java/Kotlin static checks, bridge behavior, Android apply-native idempotence, Pro UI, Garage Hub, shared crypto/data, offline assets, and security headers.
- **10 simulated-browser checks remain skipped** because the approved package feed did not allow installation of `happy-dom`.

### GearBunny PWA

- **21 regression/security checks passed, 0 failed.**
- **16 consolidated UI smoke checks passed, 0 failed.**
- JavaScript syntax, manifest validation, offline asset wiring, migration safety, external-link sanitation, Gear/Activity Hub/equestrian behavior, shared crypto/data, wallet privacy controls, and security headers.

### GarageBunny PWA

- JavaScript syntax, manifest JSON, required asset presence, shared-file identity, and package integrity checks passed.
- The same shared wallet/core/CSS files used by GearBunny and Android are byte-for-byte identical in all three candidates.

## Important boundaries and remaining release gates

The autonomous code gate is complete, but this is **not yet a production-certified or signed release**.

Before production deployment or replacing the installed Android app, complete:

1. Samsung phone and tablet testing for unlock, WebAuthn PRF capability, presentation mode, background/idle relock, attachment display, expiry reminder replacement, encrypted backup, and restore.
2. Chrome/Edge/Samsung Internet PWA checks, including a fresh offline restart and an upgrade from 12d with existing data.
3. TalkBack/screen-reader, large-text, keyboard/switch, portrait/landscape, forced-colors, and reduced-motion checks.
4. Android compile on JDK 21 with the Android SDK, followed by debug install, crash/log review, release signing, and upgrade-without-data-loss validation.
5. Production dependency vulnerability audit in the Android build environment. The current execution environment blocked package installation with an HTTP 403 and does not contain the Android SDK.
6. Final owner approval after the device matrix passes.

## Deployment boundary

- No Netlify production deployment was performed.
- No Android APK/AAB was compiled or signed.
- No installed app was changed.
- No real identity, insurance, medical, or registration document should be used until the device security test matrix passes.
