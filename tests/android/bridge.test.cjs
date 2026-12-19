const { test } = require('node:test');
const assert = require('node:assert/strict');
const { webcrypto } = require('node:crypto');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
const bridge = import(pathToFileURL(path.resolve(__dirname, '../../src/native.mjs')));

function harness(overrides = {}) {
  const calls = [], events = {}, timers = [];
  let now = 100000;
  const w = {
    Blob, DOMException, btoa, crypto: webcrypto, navigator: {}, Capacitor: { Plugins: {} },
    Date: { now: () => now },
    ACTS: {}, history: { length: 1 }, location: { hash: '#/today' },
    document: { getElementById: () => ({ hidden: true }) },
    addEventListener: (name, fn) => { events[name] = fn; },
    setTimeout: (fn, delay) => { timers.push({ fn, delay }); return timers.length; },
    clearTimeout: () => {},
    toast: message => calls.push(['notice', message]),
    GBConsolidated: { lock: () => calls.push(['lock']) },
    handleShared: (...args) => calls.push(['incoming', ...args]),
    go: route => calls.push(['go', route])
  };
  const plugins = {
    cacheDirectory: 'CACHE',
    App: {
      addListener: async (name, fn) => { events[name] = fn; },
      minimizeApp: async () => calls.push(['minimize'])
    },
    Filesystem: {
      mkdir: async () => {}, readdir: async () => ({ files: [] }),
      stat: async () => ({}),
      writeFile: async options => { calls.push(['write', options]); return { uri: 'content://private/export' }; },
      deleteFile: async options => calls.push(['delete', options])
    },
    GearBunny: {
      saveFile: async options => calls.push(['save', options]),
      takeShared: async () => ({ available: false })
    },
    LocalNotifications: {
      checkPermissions: async () => ({ display: 'prompt' }),
      requestPermissions: async () => ({ display: 'granted' }),
      schedule: async options => calls.push(['schedule', options]),
      cancel: async options => calls.push(['cancel', options]),
      addListener: async (name, fn) => { events[name] = fn; }
    },
    Geolocation: {
      checkPermissions: async () => ({ location: 'granted' }),
      getCurrentPosition: async () => ({ coords: { latitude: 47, longitude: -122 } }),
      clearWatch: async options => calls.push(['clear', options])
    },
    Share: { share: async options => calls.push(['share', options]) }
  };
  for (const [name, methods] of Object.entries(overrides)) Object.assign(plugins[name], methods);
  return { w, plugins, calls, events, timers, advance: amount => { now += amount; } };
}

test('native exports preserve binary bytes, sanitize names, and never write a cache copy', async () => {
  const { installNative } = await bridge;
  const h = harness();
  await installNative(h.w, h.plugins);
  await h.w.GBNative.saveFile('../wallet.gbbackup', new Blob([new Uint8Array([0, 128, 255])]), 'application/json');
  const saved = h.calls.find(([name]) => name === 'save')[1];
  assert.equal(saved.name, '-wallet.gbbackup');
  assert.deepEqual([...Buffer.from(saved.data, 'base64')], [0, 128, 255]);
  assert.equal(h.calls.some(([name]) => name === 'write'), false);
  const handle = await h.w.showSaveFilePicker({ suggestedName: 'backup.gbbackup' });
  const writer = await handle.createWritable();
  await writer.write(new Blob(['encrypted']));
  await writer.close();
  assert.equal(h.calls.filter(([name]) => name === 'save').length, 2);
});

test('oversized exports and cancelled/failed saves do not report success', async () => {
  const { installNative, encodeFile } = await bridge;
  const h = harness({ GearBunny: { saveFile: async () => { throw { code: 'CANCELLED' }; } } });
  await installNative(h.w, h.plugins);
  await assert.rejects(encodeFile(h.w, new Blob([new Uint8Array(32 * 1024 * 1024 + 1)])), /exceeds 32 MB/);
  await assert.rejects(h.w.GBNative.saveFile('file', new Blob(['x'])), { name: 'AbortError' });
  h.plugins.GearBunny.saveFile = async () => { throw new Error('private provider details'); };
  await h.w.download('file', new Blob(['x']));
  assert.match(h.calls.find(([name]) => name === 'notice')[1], /could not be saved/);
  assert.equal(JSON.stringify(h.calls).includes('private provider details'), false);
});

test('only explicit shares enter a narrowly scoped temporary cache and are cleaned', async () => {
  const { installNative } = await bridge;
  const h = harness({ Filesystem: { readdir: async () => ({ files: [{ name: 'old.pdf' }] }) } });
  await installNative(h.w, h.plugins);
  assert.equal(h.calls[0][0], 'delete');
  assert.equal(h.calls[0][1].path, 'gb-share/old.pdf');
  const file = new Blob(['selected']);
  file.name = '../selected.pdf';
  await h.w.navigator.share({ title: 'Explicit share', files: [file], nativeFiles: ['file:///private/secret'] });
  const written = h.calls.find(([name]) => name === 'write')[1];
  assert.match(written.path, /^gb-share\/[0-9a-f-]+--selected.pdf$/);
  assert.deepEqual(h.calls.find(([name]) => name === 'share')[1].files, ['content://private/export']);
  assert.equal(h.timers[0].delay, 300000);
  h.timers[0].fn();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(h.calls.filter(([name]) => name === 'delete').length, 2);
  assert.equal(h.w.navigator.canShare({ files: [{ name: 'fake' }] }), false);
});

test('notification permission failures surface; private reminder payloads and IDs pass through unchanged', async () => {
  const { installNative } = await bridge;
  const h = harness({ LocalNotifications: { requestPermissions: async () => ({ display: 'denied' }) } });
  await installNative(h.w, h.plugins);
  const adapter = h.w.Capacitor.Plugins.LocalNotifications;
  await assert.rejects(adapter.requestPermissions(), /not enabled/);
  assert.match(h.calls.find(([name]) => name === 'notice')[1], /Android notification settings/);
  h.plugins.LocalNotifications.requestPermissions = async () => ({ display: 'granted' });
  await h.w.ACTS['notify-on']();
  const options = { notifications: [{ id: 123, title: 'Gear Bunny', body: 'A private document expires soon.', schedule: { at: new Date() } }] };
  await adapter.schedule(options);
  await adapter.cancel({ notifications: [{ id: 123 }] });
  assert.equal(h.calls.find(([name]) => name === 'schedule')[1], options);
  assert.deepEqual(h.calls.find(([name]) => name === 'cancel')[1], { notifications: [{ id: 123 }] });
});

test('native pause keeps short picker visits, relocks after 30 seconds, and rejects unsafe routes', async () => {
  const { installNative, safeRoute } = await bridge;
  const h = harness();
  await installNative(h.w, h.plugins);
  h.events.gearbunnyPause();
  h.events.appStateChange({ isActive: false });
  assert.equal(h.calls.length, 0);
  h.advance(29999);
  h.events.gearbunnyResume();
  assert.equal(h.calls.length, 0);
  h.events.gearbunnyPause();
  h.advance(30000);
  h.events.gearbunnyResume();
  h.w.location.hash = '#/settings';
  h.events.backButton({ canGoBack: false });
  assert.deepEqual(h.calls.at(-1), ['go', '#/shed']);
  const goCount = h.calls.filter(([name]) => name === 'go').length;
  h.events.localNotificationActionPerformed({ notification: { extra: { url: 'javascript:alert(1)' } } });
  assert.equal(h.calls.filter(([name]) => name === 'go').length, goCount);
  h.events.localNotificationActionPerformed({ notification: { extra: { url: '#/gobunnies/wallet' } } });
  assert.deepEqual(h.calls.at(-1), ['go', '#/gobunnies/wallet']);
  h.events.localNotificationActionPerformed({ notification: { extra: { url: '#/today' } } });
  assert.deepEqual(h.calls.at(-1), ['go', '#/shed']);
  assert.equal(h.calls.filter(([name]) => name === 'lock').length, 5);
  h.events.gearbunnyLock();
  assert.equal(h.calls.filter(([name]) => name === 'lock').length, 6);
  for (const value of ['https://evil.test', '//evil.test', '#/x"><img', null]) assert.equal(safeRoute(value), null);
});

test('location denial is explicit and clearing a pending watch prevents later tracking', async () => {
  const { installNative } = await bridge;
  let release, watched = 0;
  const h = harness({ Geolocation: {
    checkPermissions: () => new Promise(resolve => { release = resolve; }),
    watchPosition: async () => { watched++; return 'native-watch'; }
  } });
  await installNative(h.w, h.plugins);
  const id = h.w.navigator.geolocation.watchPosition(() => assert.fail('Unexpected position'));
  h.w.navigator.geolocation.clearWatch(id);
  release({ location: 'granted' });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(watched, 0);
  h.plugins.Geolocation.checkPermissions = async () => ({ location: 'denied' });
  h.plugins.Geolocation.requestPermissions = async () => ({ location: 'denied' });
  const error = await new Promise(resolve => h.w.navigator.geolocation.getCurrentPosition(() => assert.fail('Unexpected position'), resolve));
  assert.match(error.message, /permission/);
  assert.match(h.calls.find(([name]) => name === 'notice')[1], /Android location permissions/);
});

test('incoming shares are consumed through the existing importer and failures stay visible', async () => {
  const { installNative } = await bridge;
  const h = harness({ GearBunny: { takeShared: async () => ({ available: true, text: 'synthetic', files: [] }) } });
  await installNative(h.w, h.plugins);
  assert.deepEqual(h.calls.slice(-2), [['lock'], ['incoming', 'synthetic', []]]);
  h.plugins.GearBunny.takeShared = async () => { throw new Error('Private file path'); };
  h.events.resume();
  await new Promise(resolve => setImmediate(resolve));
  assert.match(h.calls.at(-1)[1], /Shared content could not be read/);
  assert.equal(JSON.stringify(h.calls).includes('Private file path'), false);
});
