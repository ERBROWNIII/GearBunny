const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'activity-hub.js'), 'utf8');
const escape = value => String(value == null ? '' : value).replace(/[&<>"']/g, char =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

function app(state) {
  let stored = JSON.stringify(state || { activityHub: { links: {} } });
  const ctx = {
    S: JSON.parse(stored), SCREENS: {
      settings: () => ({ body: 'settings' }), plan: () => ({ body: 'plan' }),
      prep: id => ({ body: 'night before ' + id }), go: id => ({ body: 'session ' + id }),
      more: () => ({ body: 'more' })
    }, ACTS: {}, FORMS: {}, document: { addEventListener() {} }, URL,
    esc: escape,
    sel: (name, label, options, value) => `<label>${label}<select name="${name}">${options.map(([id, title]) => `<option value="${id}"${id === value ? ' selected' : ''}>${title}</option>`).join('')}</select></label>`,
    inp: (name, label, value) => `<label>${label}<input name="${name}" value="${escape(value)}"></label>`,
    act: id => id === 'ride-1' ? { id } : null,
    save() { stored = JSON.stringify(ctx.S); return true; },
    toast(message) { ctx.message = message; },
    go(hash) { ctx.destination = hash; }
  };
  vm.createContext(ctx);
  vm.runInContext(source, ctx, { filename: 'activity-hub.js' });
  ctx.reload = () => app(JSON.parse(stored));
  return ctx;
}

test('picker is reachable from Settings and Plan and offers every category', () => {
  const ctx = app();
  for (const screen of ['settings', 'plan']) assert.match(ctx.SCREENS[screen]().body, /href="#\/yourapps"/);
  const html = ctx.SCREENS.yourapps().body;
  for (const category of ['Ride / training', 'Navigation', 'Weather', 'Music', 'Messages']) assert.ok(html.includes(category), category);
  for (const vendor of ['Strava', 'Wahoo', 'Garmin Connect', 'Komoot', 'Ride with GPS', 'Zwift', 'TrainerRoad', 'National Weather Service', 'Spotify', 'Signal']) assert.ok(html.includes(vendor), vendor);
  assert.match(html, /Gear Bunny opens your apps; it doesn&#39;t read your data\./);
});

test('choices persist across reload, including a custom HTTPS name and URL', () => {
  let ctx = app();
  ctx.FORMS['your-apps']({ ride: 'wahoo', navigation: 'komoot', weather: 'nws', music: 'custom', music_name: 'My music', music_url: 'https://music.example/list', messages: 'signal' });
  assert.equal(ctx.destination, '#/yourapps');
  ctx = ctx.reload();
  const html = ctx.SCREENS.yourapps().body;
  for (const value of ['wahoo', 'komoot', 'nws', 'custom', 'signal']) assert.match(html, new RegExp(`value="${value}" selected`));
  assert.match(html, /value="My music"/);
  assert.match(html, /href="https:\/\/music\.example\/list" target="_blank" rel="noopener noreferrer">Open My music/);
});

test('invalid custom choices and unknown vendors do not overwrite saved choices', () => {
  const ctx = app();
  ctx.FORMS['your-apps']({ ride: 'strava' });
  for (const data of [
    { ride: 'custom', ride_name: 'Bad', ride_url: 'javascript:alert(1)' },
    { ride: 'custom', ride_name: 'Bad', ride_url: 'http://example.com' },
    { ride: 'custom', ride_name: '', ride_url: 'https://example.com' },
    { ride: 'unknown' }
  ]) {
    ctx.FORMS['your-apps'](data);
    assert.match(ctx.message, /Enter a name|Choose a valid app/);
    assert.match(ctx.reload().SCREENS.yourapps().body, /value="strava" selected/);
  }
});

test('selected ride app opens on night-before and session screens', () => {
  let ctx = app();
  assert.match(ctx.SCREENS.prep('ride-1').body, /Open Strava/);
  assert.match(ctx.SCREENS.go('ride-1').body, /Open Strava/);
  ctx.FORMS['your-apps']({ ride: '' });
  assert.doesNotMatch(ctx.reload().SCREENS.prep('ride-1').body, /Open Strava/);
  ctx.FORMS['your-apps']({ ride: 'strava' });
  ctx = ctx.reload();
  for (const screen of ['prep', 'go']) {
    const html = ctx.SCREENS[screen]('ride-1').body;
    assert.match(html, /href="https:\/\/www\.strava\.com\/" target="_blank" rel="noopener noreferrer">Open Strava/);
    assert.doesNotMatch(ctx.SCREENS[screen]('missing').body, /Open Strava/);
  }
  ctx.FORMS['your-apps']({ ride: 'custom', ride_name: 'Ride & roll', ride_url: 'https://ride.example/' });
  assert.match(ctx.reload().SCREENS.go('ride-1').body, /Open Ride &amp; roll/);
});

test('invalid saved custom links never render as launch buttons', () => {
  const ctx = app({ activityHub: { links: {}, yourApps: { ride: { id: 'custom', name: 'Unsafe', url: 'javascript:alert(1)' } } } });
  assert.doesNotMatch(ctx.SCREENS.prep('ride-1').body, /Unsafe|javascript:/);
});

test('Settings keeps the existing backup route and explains its limitations', () => {
  const screens = fs.readFileSync(path.join(__dirname, '..', 'js', 'screens2.js'), 'utf8');
  assert.match(screens, /href="#\/backup"[^]*?Backup &amp; sync/);
  assert.match(screens, /Optional file backup; no Gear Bunny sign-in or automatic sync/);
  assert.match(screens, /data-act="backup-zip"/);
  assert.match(screens, /data-act="restore-pick"/);
});
