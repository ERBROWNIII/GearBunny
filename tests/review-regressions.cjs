const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const alpha = read('alpha-lab.js');
const consolidated = read('gb-consolidated.js');
const core = read('gb-consolidated-core.js');
const actions = read('js/actions.js');
const appCore = read('js/core.js');
const cold = read('js/coldwater.js');
const ui = read('js/ui.js');
const screens2 = read('js/screens2.js');
const charge = read('js/charge.js');
const hub = read('activity-hub.js');
const sw = read('sw.js');
const headers = read('_headers');
const css = read('gb-consolidated.css');
let passed = 0;
function matches(source, pattern, message) { if (!pattern.test(source)) throw new Error(message); }
function excludes(source, pattern, message) { if (pattern.test(source)) throw new Error(message); }
function test(name, fn) {
  try { fn(); console.log('ok  ' + name); passed++; }
  catch (error) { console.error('FAIL ' + name + '\n  ' + (error.stack || error)); process.exitCode = 1; }
}

test('usage events contain no route arguments or clicked record text', () => {
  excludes(alpha, /route:\s*route\(\)|detail:\s*clean\(extra/, 'route/detail are still logged');
  matches(alpha, /screen:\s*f\.id/, 'events do not retain only a fixed screen identifier');
});
test('legacy usage data is sanitized before storage and export', () => {
  matches(alpha, /x\.events\s*=\s*sanitizeEvents\(x\.events\)/, 'legacy events are not sanitized on load');
  excludes(alpha, /events:\s*state\.events\b/, 'exports contain the raw event array');
});
test('legacy usage details are removed from localStorage on load', () => {
  const key = 'go_bunnies_alpha_gear_v1';
  const stored = new Map([[key, JSON.stringify({ version: 1, tester: 'Private nickname', events: [{ at: '2026-01-01T00:00:00Z', type: 'feature.open', feature: 'gearbook', name: 'Private title', tier: 'standard', lens: 'pro', route: '#/join/private-hash', detail: 'Private note' }] })]]);
  const context = { document: { title: 'Gear Bunny', readyState: 'loading', addEventListener() {} }, localStorage: { getItem: k => stored.get(k) || null, setItem: (k, v) => stored.set(k, String(v)) }, location: { hash: '#/today' }, Date, console };
  context.window = context; vm.createContext(context); vm.runInContext(alpha, context);
  const event = JSON.parse(stored.get(key)).events[0];
  if ('route' in event || 'detail' in event || event.name !== 'Gear records & Gear Book' || 'tester' in JSON.parse(stored.get(key))) throw new Error('Stored legacy event was not sanitized.');
});
test('wallet decrypt results are discarded after the session changes', () => {
  matches(consolidated, /vaultEpoch/, 'wallet session generation is missing');
  matches(consolidated, /epoch !== vaultEpoch/, 'decryption does not reject stale results');
});
test('restore snapshots encrypted wallet records before replacement', () => {
  matches(consolidated, /vaultRecords:\s*previousBoxes/, 'safety snapshot omits existing ciphertexts');
  matches(consolidated, /pre_restore/, 'pre-restore snapshot is missing');
  excludes(consolidated, /localStorage\.setItem\(KEY \+ "_pre_restore_[\s\S]{0,180}catch/, 'snapshot write errors are swallowed');
});
test('wallet restore rolls back persisted stores on a later failure', () => {
  matches(consolidated, /replaceBoxes\(previousBoxes\)/, 'wallet records are not restored on failure');
  matches(consolidated, /restoreObject\(p\.core\)/, 'core restore path is missing');
});
test('failed rollback retains its pre-restore safety snapshot', () => {
  const remove = consolidated.indexOf('localStorage.removeItem(snapKey)');
  const rollback = consolidated.indexOf('replaceBoxes(previousBoxes)');
  if (remove < rollback) throw new Error('snapshot is deleted before rollback succeeds');
});
test('pagehide renders the locked wallet state', () => {
  matches(consolidated, /addEventListener\("pagehide", function \(\) \{ if \(unlocked\) lockVault\("", true\); \}\)/, 'pagehide bypasses the normal locked render path');
});
test('cross-tab vault changes invalidate unlocked sessions', () => {
  matches(consolidated, /addEventListener\("storage", function \(e\) \{ if \(e\.key === KEY\)[\s\S]{0,180}lockVault/, 'storage changes do not invalidate the wallet');
});
test('erase clears app-owned stores without deleting other apps records', () => {
  matches(actions, /GBConsolidated\.erase\(\)/, 'consolidated wallet store is not erased');
  matches(actions, /go_bunnies_alpha_gear_|BunnyAlpha\.clear/, 'alpha history is not erased');
  matches(actions, /caches\.delete\("gb-share"\)/, 'pending shared data is not erased');
  matches(consolidated, /LocalNotifications\.cancel|plugin\.cancel/, 'wallet expiry notifications are not cancelled');
  matches(consolidated, /eventIds = \(state\.events \|\| \[\]\)\.map\(function \(e\) \{ return Math\.abs\(hash\(e\.id\)\); \}\)/, 'club-event notification IDs are not collected');
  matches(consolidated, /\.concat\(eventIds\.map\(function \(id\) \{ return \{ id: id \}; \}\)\)/, 'club-event notifications are not cancelled');
  matches(consolidated, /allBoxes\(\)\.catch\(function \(\) \{ return \[\]; \}\)[\s\S]{0,600}clearBoxes/, 'wallet ID lookup failure prevents later erase attempts');
  matches(consolidated, /\.then\(clearBoxes\)\.then\(function \(\) \{ localStorage\.removeItem\(KEY\)/, 'wallet clear failures are reported as successful erases');
});
test('removing a club event cancels its scheduled notification', () => {
  matches(consolidated, /event-delete[\s\S]{0,180}cancelEventNotification/, 'event deletion leaves its notification scheduled');
  matches(consolidated, /function cancelEventNotification\(id\)[\s\S]{0,300}plugin\.cancel/, 'event notification cancellation helper is missing');
});
test('shared stock updates replace locker assignments', () => {
  matches(appCore, /if \(e\) \{ e\.name = s\.name; e\.count = s\.count; e\.lockers = s\.lockers \|\| \[\]; \}/, 'imported stock locker assignments are ignored for existing items');
});
test('shared stock updates remove deleted sender items', () => {
  matches(appCore, /var incomingStockIds = \(pl\.stock \|\| \[\]\)\.map[\s\S]{0,220}S\.stock = S\.stock\.filter/, 'deleted sender stock items remain on the receiver');
});
test('shared stock ID collisions are rejected before mutation', () => {
  matches(appCore, /stockCollision[\s\S]{0,200}return \{ ok: false/, 'a shared stock ID can overwrite another person item');
});
test('manual water readings reject missing values', () => {
  matches(cold, /value\s*===\s*null[\s\S]{0,100}String\(value\)\.trim\(\)\s*===\s*""/, 'blank Celsius values can still become 32°F');
});
test('saved spot temperatures precede marine-model lookup', () => {
  matches(cold, /if\s*\(sp\s*&&\s*sp\.lastF[\s\S]{0,180}return Promise\.resolve\(fallback/, 'marine lookup wins over saved spot data');
});
test('sport-specific charging items survive centralized charge defaults', () => {
  matches(charge, /snow:\s*\[[^\]]*Avalanche beacon[^\]]*Heated socks/, 'snow charging items are missing');
  matches(charge, /mountain:\s*\[[^\]]*GPS\s*\/\s*inReach/, 'mountain GPS item is missing');
  excludes(appCore, /k\.charge\s*=\s*\[\];\s*k\.dark/, 'sport defaults are cleared');
});
test('imported schedules validate identifiers before state mutation', () => {
  matches(appCore, /validateJoinPayload/, 'schedule validator is missing');
  matches(appCore, /function applyJoin\(pl\)[\s\S]{0,240}validateJoinPayload/, 'schedule is mutated before validation');
});
test('shared schedule fragments validate schema before rendering', () => {
  matches(appCore, /function readPayload[\s\S]{0,220}validateJoinPayload/, 'decoded schedule schema is not checked');
  matches(screens2, /data-p=.*esc\(b64\)/, 'schedule fragment is not escaped in the action attribute');
});
test('map CSP permits the existing pinned MapLibre assets', () => {
  matches(headers, /script-src[^;]*https:\/\/unpkg\.com/, 'MapLibre script blocked by CSP');
  matches(headers, /style-src[^;]*https:\/\/unpkg\.com/, 'MapLibre stylesheet blocked by CSP');
});
test('arrival sharing handles unavailable geolocation', () => {
  matches(hub, /here\(\)\.then\(function \(loc\)\s*\{\s*if\s*\(!loc\)/, 'null location is dereferenced');
});
test('Year in Review converts stored distances to the selected unit', () => {
  matches(core, /var unit = \(core\.settings \|\| \{\}\)\.dist/, 'display unit is not read');
  matches(core, /1\.609344/, 'per-log conversion is missing');
});
test('dark theme uses a theme-aware contrasting foreground', () => {
  matches(css, /aria-current=page\][^{]*\{[^}]*background:var\(--ink[^}]*color:var\(--bg/, 'active tab foreground is not theme-aware');
  matches(css, /\.gbc-glance\{[^}]*background:var\(--ink[^}]*color:var\(--bg/, 'glance foreground is not theme-aware');
});
test('encrypted backups include gear photos and restore photo records', () => {
  matches(consolidated, /window\.photoAllStrict\(\)/, 'backup does not read photo records');
  matches(consolidated, /photoReplaceAll\(p\.photos\)/, 'restore does not restore photo records');
});
test('complete export wording directs users to encrypted backups', () => {
  matches(read('js/screens2.js'), /Encrypted backup/, 'partial export does not point to the complete backup');
  excludes(read('js/screens.js'), /download all your records as a ZIP/i, 'welcome page overclaims export contents');
});
test('multi-select checkboxes remain arrays with a single option', () => {
  matches(ui, /el\.closest\(['"]\[role="checkbox"\],\[role="group"\]['"]\)/, 'single-option picker is not recognized as multi-select');
});
test('offline shell caches only successful app HTML navigations', () => {
  matches(sw, /res\.ok[\s\S]{0,200}text.{0,8}html/, 'failed/non-HTML response is cached');
  matches(sw, /u\.pathname === "\/" \|\| u\.pathname === "\/index\.html"/, 'non-shell navigation can replace cached app shell');
});

console.log(`\n${passed} review regression tests passed`);
