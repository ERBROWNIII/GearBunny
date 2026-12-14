const { test, expect } = require('@playwright/test');
const AxeBuilder = require('@axe-core/playwright').default;

async function sample(page) {
  await page.goto('/');
  await page.getByRole('button', { name: /Explore a sample shed/ }).click();
  await expect(page.getByRole('heading', { name: 'What matters now' })).toBeVisible();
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
    for (const [hash, marker] of [['today', 'What matters now'], ['hub', 'One calm place for the activity'], ['settings', 'Settings']]) {
      await page.goto('/#/' + hash);
      await expect(page.getByText(marker, { exact: false }).first()).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
    }
  });
}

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
  await expect(page.getByRole('heading', { name: 'What matters now' })).toBeVisible();
  await page.getByRole('link', { name: 'Open hub' }).click();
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
  await expect(cold.getByRole('heading', { name: 'What matters now' })).toBeVisible();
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

test('worker activation removes only obsolete app shells and preserves user stores', async ({ page }) => {
  await sample(page);
  await workerReady(page);
  const result = await page.evaluate(async () => {
    const keys = await caches.keys();
    const current = keys.find(key => /^gearbunny-[a-f0-9]{20}$/.test(key));
    const active = await caches.open(current);
    const stale = await caches.open('gearbunny-previous-release');
    for (const request of await active.keys()) await stale.put(request, await active.match(request));
    await caches.open('gb-share').then(cache => cache.put('/gb-share/last.json', new Response('{"text":"pending route"}')));
    await caches.open('another-app');
    const saved = localStorage.getItem('gearbunny_v1');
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
      share: await caches.open('gb-share').then(cache => cache.match('/gb-share/last.json')).then(response => response.text())
    };
  });
  expect(result.keys.some(key => /^gearbunny-[a-f0-9]{20}$/.test(key))).toBe(true);
  expect(result.keys).not.toContain('gearbunny-previous-release');
  expect(result.keys).toEqual(expect.arrayContaining(['gb-share', 'another-app']));
  expect(result.saved).toBe(true);
  expect(JSON.parse(result.share).text).toBe('pending route');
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
