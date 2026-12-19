const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { webcrypto } = require('node:crypto');

const source = fs.readFileSync(require.resolve('../js/app-lock.js'), 'utf8');

function harness(platform = false) {
  const store = new Map([['gearbunny_v1', '{"gear":["unchanged"]}']]);
  const main = { innerHTML: '' };
  const classes = new Set();
  const document = {
    body: { classList: { add: name => classes.add(name), remove: name => classes.delete(name) } },
    visibilityState: 'visible',
    addEventListener() {},
    getElementById(id) { return id === 'main' ? main : null }
  };
  const ctx = {
    console, crypto: webcrypto, TextEncoder, Uint8Array, ArrayBuffer, Promise, Date, Math, JSON,
    setTimeout: () => 1, clearTimeout() {}, localStorage: {
      getItem: key => store.has(key) ? store.get(key) : null,
      setItem: (key, value) => store.set(key, String(value)),
      removeItem: key => store.delete(key)
    },
    document, navigator: {}, location: { hostname: 'localhost' }, isSecureContext: true,
    SCREENS: { settings: () => ({ title: 'Settings', body: '<form></form>' }) },
    FORMS: {}, ACTS: {}, route() {}
  };
  ctx.window = ctx;
  if (platform) {
    ctx.PublicKeyCredential = function () {};
    ctx.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable = () => Promise.resolve(platform !== false);
    const rawId = new Uint8Array([1, 2, 3]).buffer;
    ctx.navigator.credentials = {
      create: options => { ctx.createdOptions = options; return Promise.resolve({ rawId }); },
      get: options => { ctx.assertionOptions = options; return Promise.resolve({ rawId }); }
    };
  }
  vm.createContext(ctx);
  vm.runInContext(source, ctx, { filename: 'app-lock.js' });
  return { ctx, store, main, classes };
}

test('App lock is off by default and hides unsupported platform authentication', () => {
  const h = harness();
  assert.equal(h.ctx.APP_LOCK.config().mode, 'off');
  assert.equal(h.store.has(h.ctx.APP_LOCK.key), false);
  assert.doesNotMatch(h.ctx.APP_LOCK.settingsHtml(), /name="mode" value="platform"/);
  assert.doesNotMatch(h.ctx.APP_LOCK.settingsHtml(), /name="platformFallback"/);
  assert.match(h.ctx.APP_LOCK.settingsHtml(), /Off \(default\)/);
  assert.match(h.ctx.SCREENS.settings().body, /href="#\/app-lock"/);
  assert.match(h.ctx.SCREENS['app-lock']().body, /data-form="app-lock-settings"/);
});

test('PIN is salted and hashed, accepts a correct PIN, and rejects a wrong PIN', async () => {
  const h = harness();
  await h.ctx.APP_LOCK.setPin('1234');
  const stored = JSON.parse(h.store.get(h.ctx.APP_LOCK.key));
  assert.equal(stored.pin.salt.length, 32);
  assert.equal(stored.pin.hash.length, 64);
  assert.equal(JSON.stringify(stored).includes('1234'), false);
  assert.equal(h.store.get('gearbunny_v1'), '{"gear":["unchanged"]}');
  assert.equal(h.ctx.APP_LOCK.initialize(), true);
  assert.equal(h.ctx.APP_LOCK.config().locked, true);
  assert.equal(await h.ctx.APP_LOCK.verifyPin('9999'), false);
  assert.equal(h.ctx.APP_LOCK.config().locked, true);
  assert.equal(await h.ctx.APP_LOCK.verifyPin('1234'), true);
  assert.equal(h.ctx.APP_LOCK.config().locked, false);
  await assert.rejects(h.ctx.APP_LOCK.setPin('123'), /4–6 digits/);
});

test('App locks on launch and after the configured background timeout', async () => {
  const h = harness();
  await h.ctx.APP_LOCK.setPin('5678');
  assert.equal(h.ctx.APP_LOCK.initialize(), true);
  assert.equal(h.ctx.APP_LOCK.config().locked, true);
  assert.equal(await h.ctx.APP_LOCK.verifyPin('5678'), true);

  h.ctx.APP_LOCK.handleVisibility(false, 1000);
  assert.equal(h.ctx.APP_LOCK.handleVisibility(true, 300999), false);
  h.ctx.APP_LOCK.handleVisibility(false, 400000);
  assert.equal(h.ctx.APP_LOCK.handleVisibility(true, 700000), true);
  assert.equal(h.ctx.APP_LOCK.config().locked, true);
  assert.ok(h.classes.has('app-locked'));
});

test('Platform lock requires a fallback PIN and offers both configured methods', async () => {
  const h = harness(true);
  const submit = h.ctx.FORMS['app-lock-settings'];
  await submit({ mode: 'platform', pin: '2468', pinConfirm: '2468', timeoutMinutes: '5' });
  assert.equal(h.ctx.APP_LOCK.config().mode, 'platform');
  assert.equal(h.ctx.APP_LOCK.config().hasPin, true);
  assert.equal(h.ctx.APP_LOCK.config().hasPlatform, true);
  assert.equal(h.ctx.createdOptions.publicKey.authenticatorSelection.authenticatorAttachment, 'platform');
  assert.equal(h.ctx.createdOptions.publicKey.authenticatorSelection.userVerification, 'required');

  assert.equal(h.ctx.APP_LOCK.initialize(), true);
  assert.match(h.main.innerHTML, /app-lock-biometric/);
  assert.match(h.main.innerHTML, /Use PIN instead/);
  assert.equal(await h.ctx.APP_LOCK.authenticatePlatform(), true);
  assert.equal(h.ctx.assertionOptions.publicKey.userVerification, 'required');
  assert.equal(h.ctx.APP_LOCK.config().locked, false);
});

test('PIN mode can enroll and offer platform authentication as its fallback', async () => {
  const h = harness(true);
  await h.ctx.FORMS['app-lock-settings']({ mode: 'pin', pin: '8642', pinConfirm: '8642', timeoutMinutes: '5', platformFallback: true });
  assert.equal(h.ctx.APP_LOCK.config().mode, 'pin');
  assert.equal(h.ctx.APP_LOCK.config().hasPin, true);
  assert.equal(h.ctx.APP_LOCK.config().hasPlatform, true);
  assert.equal(h.ctx.createdOptions.publicKey.authenticatorSelection.authenticatorAttachment, 'platform');
  assert.equal(h.ctx.APP_LOCK.initialize(), true);
  assert.match(h.main.innerHTML, /Use Face ID or fingerprint instead/);
  assert.match(h.main.innerHTML, /Unlock with PIN/);
  assert.equal(await h.ctx.APP_LOCK.authenticatePlatform(), true);
});

test('PIN fallback and forgotten-PIN reset guidance are clear', async () => {
  const h = harness(true);
  await h.ctx.FORMS['app-lock-settings']({ mode: 'platform', pin: '1357', pinConfirm: '1357', timeoutMinutes: '5' });
  assert.match(h.ctx.APP_LOCK.settingsHtml(), /export a backup/i);
  h.ctx.APP_LOCK.initialize();
  assert.match(h.main.innerHTML, /Forgot your PIN/);
  assert.match(h.main.innerHTML, /locked app cannot export a backup/i);
  assert.match(h.main.innerHTML, /reset the app, then restore that backup/i);
  assert.match(h.main.innerHTML, /app-lock-reset/);
});

test('Platform option is hidden when platform authenticator check is false or rejects', async () => {
  for (const result of [false, 'reject']) {
    const h = harness(true);
    h.ctx.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable = () =>
      result === 'reject' ? Promise.reject(new Error('unsupported')) : Promise.resolve(false);
    assert.equal(await h.ctx.APP_LOCK.refreshPlatformAvailability(), false);
    assert.equal(h.ctx.APP_LOCK.platformSupported(), false);
    assert.doesNotMatch(h.ctx.APP_LOCK.settingsHtml(), /name="mode" value="platform"/);
  }
});
