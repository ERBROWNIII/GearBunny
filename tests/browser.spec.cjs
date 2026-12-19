const { test, expect } = require('@playwright/test');
const AxeBuilder = require('@axe-core/playwright').default;

async function sample(page) {
  await page.goto('/');
  await page.getByRole('button', { name: /Explore a sample shed/ }).click();
  await expect(page.getByRole('heading', { name: 'Shed' })).toBeVisible();
}

async function workerReady(page) {
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) {
      await new Promise(resolve => navigator.serviceWorker.addEventListener('controllerchange', resolve, { once: true }));
    }
  });
}

for (const viewport of [{ width: 320, height: 640 }, { width: 768, height: 1024 }, { width: 1440, height: 900 }]) {
  test(`sample navigation fits ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await sample(page);
    for (const hash of ['today', 'hub', 'settings']) {
      await page.goto('/#/' + hash);
      if (hash === 'today') {
        await expect(page).toHaveURL(/#\/shed$/);
        await expect(page.locator('#title')).toHaveText('Shed');
      } else if (hash === 'hub') {
        await expect(page.locator('main').getByText('One calm place for the activity', { exact: false }).first()).toBeVisible();
      } else {
        await expect(page.locator('main').getByText('Look', { exact: true })).toBeVisible();
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
    }
  });
}

test('bottom navigation clears a bottom-right hosting badge', async ({ page }) => {
  await sample(page);
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 740 });
    const overlaps = await page.locator('#nav a, #nav button').evaluateAll((controls) => {
      const badge = { left: innerWidth - 160, top: innerHeight - 48 };
      return controls.filter(control => {
        const rect = control.getBoundingClientRect();
        return rect.right > badge.left && rect.bottom > badge.top;
      }).map(control => control.textContent.trim() || control.getAttribute('aria-label'));
    });
    expect(overlaps, `${width}px`).toEqual([]);
  }
});

test('onboarding has no serious or critical accessibility violations', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: /Explore a sample shed/ })).toBeVisible();
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(results.violations.filter(v => ['serious', 'critical'].includes(v.impact))).toEqual([]);
});

test('service worker serves a fresh navigation and shell assets offline', async ({ page, context }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await sample(page);
  await workerReady(page);
  const cached = await page.evaluate(async () => {
    const name = (await caches.keys()).find(key => /^gearbunny-[a-f0-9]{20}$/.test(key));
    const cache = await caches.open(name);
    const urls = ['/index.html', ...Array.from(document.querySelectorAll('script[src], link[rel="stylesheet"]'), element => element.src || element.href)];
    return Promise.all(urls.map(url => cache.match(url).then(Boolean)));
  });
  expect(cached.length).toBeGreaterThan(20);
  expect(cached.every(Boolean)).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Shed' })).toBeVisible();
  await page.getByRole('link', { name: 'More', exact: true }).click();
  await page.getByRole('link', { name: /Activity links/ }).click();
  await expect(page.getByText('One calm place for the activity')).toBeVisible();
  expect(errors).toEqual([]);
});

test('production responses enforce security, MIME and update headers without SPA rewrites', async ({ request }) => {
  const home = await request.get('/');
  expect(home.status()).toBe(200);
  expect(home.headers()['content-security-policy']).toContain("frame-ancestors 'none'");
  expect(home.headers()['x-content-type-options']).toBe('nosniff');
  expect(home.headers()['x-frame-options']).toBe('DENY');
  expect(home.headers()['cache-control']).toBe('no-cache');
  const worker = await request.get('/sw.js');
  expect(worker.headers()['content-type']).toContain('javascript');
  expect(worker.headers()['cache-control']).toBe('no-cache');
  expect(worker.headers()['service-worker-allowed']).toBe('/');
  const manifest = await request.get('/manifest.webmanifest');
  expect(manifest.headers()['content-type']).toBe('application/manifest+json');
  expect(manifest.headers()['cache-control']).toBe('no-cache');
  expect((await request.get('/missing.js')).status()).toBe(404);
  expect((await request.post('/share-target')).status()).toBe(405);
});

test('installed shell cold-starts at the PWA URL offline with saved data and all install icons', async ({ page, context }) => {
  await sample(page);
  await workerReady(page);
  const manifest = await page.evaluate(async () => {
    S.gear[0].name = 'Offline readiness bike';
    if (!save()) throw new Error('Unable to persist sample gear');
    return fetch('/manifest.webmanifest').then(response => response.json());
  });
  await page.close();
  await context.setOffline(true);
  const cold = await context.newPage();
  const errors = [];
  cold.on('pageerror', error => errors.push(error.message));
  await cold.goto(manifest.start_url);
  await expect(cold.getByRole('heading', { name: 'Shed' })).toBeVisible();
  await cold.goto('/#/shed');
  await expect(cold.getByText('Offline readiness bike', { exact: true }).first()).toBeVisible();
  for (const icon of manifest.icons) {
    expect(await cold.evaluate(async url => (await fetch(url)).ok, '/' + icon.src)).toBe(true);
  }
  expect(errors).toEqual([]);
});

test('installed share target accepts a GPX file and link offline', async ({ page, context }) => {
  await sample(page);
  await workerReady(page);
  await context.setOffline(true);
  const result = await page.evaluate(async () => {
    const form = new FormData();
    form.set('title', 'Evening ride');
    form.set('url', 'https://example.com/route');
    form.set('route', new File(['<gpx version="1.1"></gpx>'], 'ride.gpx', { type: 'application/gpx+xml' }));
    const response = await fetch('/share-target', { method: 'POST', body: form, redirect: 'manual' });
    const cache = await caches.open('gb-share');
    const record = await cache.match('/gb-share/last.json');
    return { type: response.type, record: await record.json() };
  });
  expect(result.type).toBe('opaqueredirect');
  expect(result.record).toEqual({
    text: 'Evening ride https://example.com/route',
    files: [{ name: 'ride.gpx', text: '<gpx version="1.1"></gpx>' }]
  });
});

for (const theme of ['light', 'dark']) {
  test(`sample screens have no serious or critical accessibility violations in ${theme} mode`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 740 });
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
    await sample(page);
    for (const hash of ['today', 'hub', 'settings']) {
      await page.goto('/#/' + hash);
      await expect(page.locator('main')).not.toBeEmpty();
      const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      expect(results.violations.filter(v => ['serious', 'critical'].includes(v.impact)), hash).toEqual([]);
    }
  });
}

async function activationPreservesUserStores({ page }) {
  await sample(page);
  await workerReady(page);
  await page.goto('/#/gobunnies/wallet');
  await page.locator('[data-gbc-field="vault-pass"]').fill('activation test passphrase');
  await page.locator('[data-gbc-field="vault-pass2"]').fill('activation test passphrase');
  await page.getByRole('button', { name: 'Create encrypted wallet' }).click();
  await page.locator('[data-gbc-field="record-title"]').fill('Activation regression document');
  await page.getByRole('button', { name: 'Encrypt and save' }).click();
  await expect(page.locator('.gbc-record')).toContainText('Activation regression document');
  await page.getByRole('button', { name: 'Lock now' }).click();

  // Stop forecast/reminder saves before taking byte-for-byte storage snapshots.
  await page.goto('/LICENSES.txt');
  await workerReady(page);
  const result = await page.evaluate(async () => {
    async function walletRecords() {
      const db = await new Promise((resolve, reject) => {
        const request = indexedDB.open('go-bunnies-secure-v1', 1);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      try {
        return await new Promise((resolve, reject) => {
          const transaction = db.transaction('records');
          const request = transaction.objectStore('records').getAll();
          transaction.oncomplete = () => resolve(request.result);
          transaction.onabort = () => reject(transaction.error);
          transaction.onerror = () => reject(transaction.error);
        });
      } finally { db.close(); }
    }
    const keys = await caches.keys();
    const current = keys.find(key => /^gearbunny-[a-f0-9]{20}$/.test(key));
    if (!current) throw new Error('No installed application shell');
    const active = await caches.open(current);
    for (const name of ['gearbunny-previous-release', 'gearbunny-2026-12-11a', 'gearbunny-00000000000000000000']) {
      const stale = await caches.open(name);
      for (const request of await active.keys()) await stale.put(request, await active.match(request));
    }
    await caches.open('gb-share').then(cache => cache.put('/gb-share/last.json', new Response('{"text":"pending route"}')));
    for (const name of ['another-app', 'gearbunny-user-data']) {
      await caches.open(name).then(cache => cache.put('/user-record', new Response('keep this record')));
    }
    const saved = localStorage.getItem('gearbunny_v1');
    const config = localStorage.getItem('go_bunnies_gear_consolidated_v1');
    const wallet = await walletRecords();
    const shell = await active.match('/index.html').then(response => response.text());
    const changed = new Promise(resolve => navigator.serviceWorker.addEventListener('controllerchange', resolve, { once: true }));
    const registration = await navigator.serviceWorker.register('/sw.js?upgrade-check=1');
    const worker = registration.installing || registration.waiting || registration.active;
    if (worker.state !== 'activated') {
      await new Promise(resolve => worker.addEventListener('statechange', function activated() {
        if (worker.state === 'activated') { worker.removeEventListener('statechange', activated); resolve(); }
      }));
    }
    await changed;
    return {
      keys: await caches.keys(),
      saved: localStorage.getItem('gearbunny_v1') === saved,
      share: await caches.open('gb-share').then(cache => cache.match('/gb-share/last.json')).then(response => response.text()),
      configSaved: localStorage.getItem('go_bunnies_gear_consolidated_v1') === config,
      wallet,
      walletSaved: JSON.stringify(await walletRecords()) === JSON.stringify(wallet),
      shellSaved: await caches.open(current).then(cache => cache.match('/index.html')).then(response => response.text()) === shell,
      unrelated: await Promise.all(['another-app', 'gearbunny-user-data'].map(name =>
        caches.open(name).then(cache => cache.match('/user-record')).then(response => response && response.text())))
    };
  });
  expect(result.keys.some(key => /^gearbunny-[a-f0-9]{20}$/.test(key))).toBe(true);
  expect(result.keys).not.toContain('gearbunny-previous-release');
  expect(result.keys).toEqual(expect.arrayContaining(['gb-share', 'another-app']));
  expect(result.saved).toBe(true);
  expect(JSON.parse(result.share).text).toBe('pending route');
  expect(result.keys).not.toContain('gearbunny-2026-12-11a');
  expect(result.keys).not.toContain('gearbunny-00000000000000000000');
  expect(result.keys).toContain('gearbunny-user-data');
  expect(result.unrelated).toEqual(['keep this record', 'keep this record']);
  expect(result.shellSaved).toBe(true);
  expect(result.configSaved).toBe(true);
  expect(result.wallet).toHaveLength(1);
  expect(result.wallet[0].box.iv).toBeTruthy();
  expect(result.wallet[0].box.data).toBeTruthy();
  expect(JSON.stringify(result.wallet)).not.toContain('Activation regression document');
  expect(result.walletSaved).toBe(true);
  await page.context().setOffline(true);
  await page.goto('/#/gobunnies/wallet');
  await page.locator('[data-gbc-field="vault-pass"]').fill('activation test passphrase');
  await page.getByRole('button', { name: 'Unlock', exact: true }).click();
  await expect(page.locator('.gbc-record')).toContainText('Activation regression document');
}

test('worker activation removes only obsolete app shells and preserves user stores', activationPreservesUserStores);

test('worker activation storage snapshots are isolated from delayed forecast saves', async ({ page }) => {
  let forecastRequests = 0;
  await page.exposeFunction('forecastRequested', () => { forecastRequests++; });
  await page.addInitScript(() => {
    let releaseForecast, forecastSaved, pending = false, released = false;
    const forecast = new Promise(resolve => { releaseForecast = resolve; });
    const saved = new Promise(resolve => { forecastSaved = resolve; });
    window.__fetch = async () => {
      pending = true;
      await window.forecastRequested();
      await forecast;
      return new Response(JSON.stringify({ hourly: { time: [] } }));
    };
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      setItem.call(this, key, value);
      if (released && key === 'gearbunny_v1') forecastSaved();
    };
    const register = ServiceWorkerContainer.prototype.register;
    ServiceWorkerContainer.prototype.register = async function (url, options) {
      if (url.includes('upgrade-check') && pending) {
        released = true;
        releaseForecast();
        await saved;
      }
      return register.call(this, url, options);
    };
  });
  await activationPreservesUserStores({ page });
  expect(forecastRequests).toBeGreaterThan(0);
});

test('person dialog supports keyboard focus, tab wrapping and Escape', async ({ page }) => {
  await sample(page);
  const trigger = page.getByRole('button', { name: /Switch person/ });
  await trigger.focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: /Who's using/ });
  await expect(dialog).toBeVisible();
  const buttons = dialog.getByRole('button');
  await expect(buttons.first()).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(buttons.last()).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(buttons.first()).toBeFocused();
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(results.violations.filter(v => ['serious', 'critical'].includes(v.impact))).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
  await page.getByRole('link', { name: 'Shed', exact: true }).click();
  await expect(page).toHaveURL(/#\/shed$/);
});

test('#/today redirects to the Shed home screen', async ({ page }) => {
  await sample(page);
  await page.goto('/#/today');
  await expect(page).toHaveURL(/#\/shed$/);
  await expect(page.getByRole('heading', { name: 'Shed' })).toBeVisible();
});

test('gear rows show a photo or initial and one status control', async ({ page }) => {
  await sample(page);
  const row = page.locator('.gear-row').first();
  await expect(row.locator('.gear-thumb')).toBeVisible();
  await expect(row.locator('.gear-thumb')).toContainText(/[A-Z]/);
  await expect(row.locator('.status-button')).toHaveCount(1);
});

test('Needs you appears for upcoming care and hides when the gear is clear', async ({ page }) => {
  await sample(page);
  await page.getByRole('link', { name: /See all \d+/ }).click();
  const lent = page.locator('.needs-card').filter({ hasText: 'Floor pump lent to Dan' });
  await expect(lent).toBeVisible();
  await lent.getByRole('button', { name: 'Done' }).click();
  await expect(lent).toHaveCount(0);
  await page.evaluate(() => {
    S.gear.forEach(g => { g.care = []; g.parts = []; g.life = null; g.mood = null; g.careFlag = null; g.chargeable = false; g.lent = null; });
    S.stock = [];
    S.shopping = [];
    S.rentals = [];
    S.fixes = [];
    S.dismissed = {};
    const g = S.gear.find(item => !item.gone);
    g.care = [{ id: 'home-care', name: 'Lube chain', everyUse: 150, everyDays: null, lastUse: 0, lastDate: today() }];
    g.meter = 135;
    save();
  });
  await page.goto('/#/shed');
  await expect(page.getByRole('heading', { name: 'Needs you · 1' })).toBeVisible();
  await expect(page.getByText('Lube chain', { exact: false }).first()).toBeVisible();
  await expect(page.locator('.needs-you')).not.toContainText('undefined');
  await page.getByRole('button', { name: 'Remind me' }).click();
  await expect(page.getByRole('heading', { name: 'Needs you · 1' })).toBeHidden();
  await page.evaluate(() => { S.gear.forEach(g => { g.care = []; }); S.dismissed = {}; save(); });
  await page.reload();
  await expect(page.locator('.needs-you')).toHaveCount(0);
});

test('Home shows three urgent needs and links to the complete list', async ({ page }) => {
  await sample(page);
  await page.evaluate(() => {
    S.gear.forEach(g => { g.care = []; g.parts = []; g.life = null; g.chargeable = false; g.lent = null; });
    S.stock = []; S.shopping = []; S.rentals = []; S.dismissed = {};
    const g = S.gear.find(item => !item.gone);
    g.meter = 100;
    g.care = [
      { id: 'later', name: 'Soon care', everyUse: 110, lastUse: 0 },
      { id: 'due', name: 'Overdue care', everyUse: 90, lastUse: 0 },
      { id: 'due2', name: 'Due care', everyUse: 100, lastUse: 0 },
      { id: 'soon2', name: 'Another care', everyUse: 120, lastUse: 0 }
    ];
    save();
  });
  await page.reload();
  await expect(page.locator('.needs-you .needs-card')).toHaveCount(3);
  await expect(page.locator('.needs-you .needs-card').first()).toContainText('Overdue care');
  await expect(page.getByRole('link', { name: 'See all 4 ›' })).toBeVisible();
  await page.getByRole('link', { name: 'See all 4 ›' }).click();
  await expect(page.locator('.needs-card')).toHaveCount(4);
  await expect(page.getByText('Another care', { exact: false })).toBeVisible();
});

test('charging reminders are grouped and can be completed individually or all at once', async ({ page }) => {
  await sample(page);
  await page.getByRole('link', { name: /See all \d+/ }).click();
  const card = page.locator('.needs-card').filter({ hasText: 'Charge tonight' });
  await expect(card).toContainText('Charge tonight · 4 items');
  await card.locator('.needs-copy > span').click();
  await expect(card.getByRole('button', { name: /Charge tonight/ })).toBeFocused();
  await expect(card.locator('.charge-item')).toHaveCount(4);
  await card.locator('.charge-item').first().getByRole('button', { name: 'Done' }).click();
  await expect(card).toContainText('Charge tonight · 3 items');
  await expect(card.locator('.charge-item')).toHaveCount(3);
  await card.getByRole('button', { name: 'Charged all' }).click();
  await expect(card).toHaveCount(0);
});

test('reminding a charge group postpones its items without marking them charged', async ({ page }) => {
  await sample(page);
  await page.getByRole('link', { name: /See all \d+/ }).click();
  const before = await page.evaluate(() => homeChargeItems(NOW(), active().id).map(x => [x.g.id, x.g.lastCharged]));
  const card = page.locator('.needs-card').filter({ hasText: 'Charge tonight' });
  await card.getByRole('button', { name: 'Remind me' }).click();
  await expect(card).toHaveCount(0);
  expect(await page.evaluate(ids => ids.map(([id]) => [id, gear(id).lastCharged]), before)).toEqual(before);
  await page.evaluate(() => { Object.keys(S.dismissed).forEach(key => { if (key.startsWith('home-remind-charge-')) S.dismissed[key] = addDays(today(), -1); }); save(); });
  await page.reload();
  await expect(card).toContainText('Charge tonight · 4 items');
});

test('Needs you cards have accessible status buttons over their icons', async ({ page }) => {
  await sample(page);
  await page.getByRole('link', { name: /See all \d+/ }).click();
  const cards = page.locator('.needs-card');
  const count = await cards.count();
  for (let i = 0; i < count; i++) {
    await expect(cards.nth(i).locator('.needs-media button.status-button')).toHaveCount(1);
  }
  const care = cards.filter({ hasText: 'Gravel bike · Lube chain' });
  await care.getByRole('button', { name: /Change status for Gravel bike/ }).click();
  await expect(page.getByRole('dialog', { name: /Gravel bike's status/ })).toBeVisible();
});

test('care due soon sets the item status to Needs care', async ({ page }) => {
  await sample(page);
  const id = await page.evaluate(() => {
    const g = S.gear.find(item => !item.gone && !item.chargeable);
    g.mood = null;
    g.care = [{ id: 'soon-care', name: 'Lube chain', everyUse: 150, everyDays: null, lastUse: 0, lastDate: today() }];
    g.meter = 135;
    save();
    return g.id;
  });
  await page.goto('/#/gear/' + id);
  await expect(page.locator('.status-pill')).toHaveText('Needs care');
  await expect(page.locator('.status-dial.care')).toBeVisible();
  await expect(page.getByText('Next up: Lube chain', { exact: false })).toBeVisible();
  await expect(page.getByText('Ready to go', { exact: true })).toHaveCount(0);
});

test('Plan has no Plus or Pro labels by default and alpha tools stay in Settings', async ({ page }) => {
  await sample(page);
  await page.goto('/#/plan');
  await expect(page.locator('[data-alpha-tier-label], .gb-tier-mark, .gb-tier-switch, #alphaLensButton')).toHaveCount(0);
  await expect(page.locator('main')).not.toContainText(/\b(?:Plus|Pro)\b/);
  await page.goto('/#/settings');
  await expect(page.getByRole('heading', { name: 'Alpha tools' })).toBeVisible();
});

test('Shed, Plan and gear detail do not overflow at 320, 768 or 1440 pixels', async ({ page }) => {
  await sample(page);
  const id = await page.evaluate(() => S.gear.find(g => !g.chargeable).id);
  for (const width of [320, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const route of ['/shed', '/plan', '/gear/' + id]) {
      await page.goto('/#' + route);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    }
  }
});

test('the centred add button opens a sheet and Escape closes it', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await sample(page);
  const center = await page.locator('#nav-add').evaluate(button => {
    const rect = button.getBoundingClientRect();
    return rect.left + rect.width / 2;
  });
  expect(Math.abs(center - 160)).toBeLessThanOrEqual(1);
  await page.getByRole('button', { name: 'Add something' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add' });
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});

test('mood dialog wraps focus from the selected radio', async ({ page }) => {
  await sample(page);
  const gearId = await page.evaluate(() => S.gear[0].id);
  await page.goto('/#/gear/' + gearId);
  await page.locator('[data-act="mood-open"]').click();
  const dialog = page.getByRole('dialog', { name: /'s status/ });
  const radios = dialog.getByRole('radio');
  await expect(radios.first()).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(radios.nth(1)).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(dialog.getByRole('button').last()).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(radios.nth(1)).toBeFocused();
});

test('dialog radio tab stops respect selection, eligibility and form ownership', async ({ page }) => {
  await sample(page);
  await page.evaluate(() => openSheet(`
    <h2>Radio groups</h2>
    <form>
      <input type="radio" name="group[]" aria-label="First">
      <input type="radio" name="group[]" aria-label="Selected" checked>
    </form>
    <form>
      <input type="radio" name="group[]" aria-label="Disabled" disabled>
      <input type="radio" name="group[]" aria-label="Unselected first">
      <input type="radio" name="group[]" aria-label="Unselected second">
    </form>
    <button>Last</button>
  `));
  const dialog = page.getByRole('dialog', { name: 'Radio groups' });
  const selected = dialog.getByRole('radio', { name: 'Selected', exact: true });
  await expect(selected).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(dialog.getByRole('button', { name: 'Last' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(selected).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(dialog.getByRole('radio', { name: 'Unselected first' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(dialog.getByRole('button', { name: 'Last' })).toBeFocused();

  await page.evaluate(() => openSheet(`
    <h2>Final radio group</h2>
    <button>First</button>
    <input type="radio" name="choice" aria-label="Choice one">
    <input type="radio" name="choice" aria-label="Choice two">
  `));
  const finalGroup = page.getByRole('dialog', { name: 'Final radio group' });
  await expect(finalGroup.getByRole('button', { name: 'First' })).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(finalGroup.getByRole('radio', { name: 'Choice one' })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(finalGroup.getByRole('radio', { name: 'Choice two' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(finalGroup.getByRole('button', { name: 'First' })).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(finalGroup.getByRole('radio', { name: 'Choice two' })).toBeFocused();
});
