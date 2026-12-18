const { spawnSync } = require('node:child_process');
const assert = require('node:assert/strict');

const offline = [
  'all JavaScript parses',
  '12e consolidated assets are loaded and cached',
  'security headers constrain embedding and unnecessary device permissions',
  'shared external-link sanitizer blocks executable schemes and keeps trusted deep links',
  'schema 1 migrates to schema 3 without losing gear and keeps a true pre-upgrade snapshot',
  'schema 2 combined tyre pressure migrates to separate front and rear values',
  'schema 3 hub and split pressures survive a save/load round trip',
  'gear refinement leaves Today free of the tier cockpit',
  'bike edit stays concise and custom wheel detail is optional',
  'gear page exposes stock/modified setup and maintenance history',
  'settings exposes the newest pre-migration snapshot',
  'activity hub registers before app state initializes',
  'activity hub joins prep, launch links, conditions, crew and sharing',
  'active dashboard recommends services for the next activity context',
  'activity hub uses valid established tokens and protected external links',
  'unsafe custom launch schemes are rejected',
  'crafted schedule identifiers are rejected before state mutation',
  'malformed nested schedule data is rejected before mutation',
  'valid shared schedules remain importable',
  'shared stock IDs cannot replace another person stock',
  'shared stock counts must be numeric',
  'vehicle handshake is local and explicit rather than fake sync',
  'activity links stay reachable in More without adding a Home banner',
  'equestrian is a first-class locker with care and readiness',
  'consolidated UI is linked from both app navigation surfaces',
  'wallet presentation, automatic relock and private notifications are wired',
  'shared crypto and data tests pass'
];
const shared = [
  'alpha codes normalize and cohorts are deterministic',
  'consolidated state migration is additive',
  'recurring calendar export includes reminder and escaping',
  'event validation rejects incomplete records',
  'event creation preserves privacy controls',
  'vault master key unlocks with the correct passphrase',
  'vault and backup creation require 12-character secrets',
  'vault rejects an incorrect passphrase',
  'encrypted backups round-trip complete payloads',
  'encrypted backups reject tampering and wrong passwords',
  'encrypted backup envelope rejects unsupported crypto settings',
  'Year in Review derives only from the selected year'
];

function run(args) {
  const result = spawnSync(process.execPath, args, { encoding: 'utf8' });
  process.stdout.write(result.stdout || '');
  process.stderr.write(result.stderr || '');
  if (result.error) throw result.error;
  assert.equal(result.status, 0, `${args[0]} failed`);
  return result.stdout;
}

for (const [file, names] of [['tests/run-offline.cjs', offline], ['tests/consolidated-core.spec.cjs', shared]]) {
  const output = run([file]);
  const passed = output.split('\n').filter(line => line.startsWith('ok  ')).map(line => line.slice(4));
  for (const name of names) assert.equal(passed.filter(item => item === name).length, 1, `missing or duplicate test: ${name}`);
}
assert.match(run(['tests/consolidated-ui-smoke.cjs', '.']), /16 consolidated UI smoke checks passed/);

const browser = [
  'sample navigation fits 320px',
  'sample navigation fits 768px',
  'sample navigation fits 1440px',
  'onboarding has no serious or critical accessibility violations',
  'service worker serves a fresh navigation and shell assets offline',
  'production responses enforce security, MIME and update headers without SPA rewrites',
  'installed shell cold-starts at the PWA URL offline with saved data and all install icons',
  'installed share target accepts a GPX file and link offline',
  'sample screens have no serious or critical accessibility violations in light mode',
  'sample screens have no serious or critical accessibility violations in dark mode',
  'worker activation removes only obsolete app shells and preserves user stores',
  'worker activation storage snapshots are isolated from delayed forecast saves',
  'person dialog supports keyboard focus, tab wrapping and Escape',
  '#/today redirects to the Shed home screen',
  'gear rows show a photo or initial and one status control',
  'Needs you appears for upcoming care and hides when the gear is clear',
  'Home shows three urgent needs and links to the complete list',
  'charging reminders are grouped and can be completed individually or all at once',
  'reminding a charge group postpones its items without marking them charged',
  'Needs you cards have accessible status buttons over their icons',
  'care due soon sets the item status to Needs care',
  'Plan has no Plus or Pro labels by default and alpha tools stay in Settings',
  'Shed, Plan and gear detail do not overflow at 320, 768 or 1440 pixels',
  'the centred add button opens a sheet and Escape closes it',
  'mood dialog wraps focus from the selected radio',
  'dialog radio tab stops respect selection, eligibility and form ownership'
];
const listing = run([require.resolve('@playwright/test/cli'), 'test', 'tests/browser.spec.cjs', '--list']);
for (const name of browser) assert.equal(listing.split('\n').filter(line => line.endsWith(' › ' + name)).length, 1, `missing or duplicate browser test: ${name}`);
console.log('Mandatory test inventory verified');
