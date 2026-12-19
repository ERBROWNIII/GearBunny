const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');

test('packaged 12e assets retain branding, offline startup, and encrypted wallet relock', async ({ page, context }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const nativeSource = fs.readFileSync(path.resolve(__dirname, '../src/native.mjs'), 'utf8');
  await page.route('**/src/native.mjs', route => route.fulfill({ contentType: 'text/javascript', body: nativeSource }));
  await page.goto('/android/index.html');
  await page.getByRole('button', { name: /Explore a sample shed/ }).click();
  await expect(page.getByRole('heading', { name: 'Shed' })).toBeVisible();
  await page.evaluate(async () => {
    // Install the Android adapter with platform mocks; never claim device certification.
    const { installNative } = await import('/src/native.mjs');
    window.Capacitor = { Plugins: {} };
    window.androidEvents = {};
    await installNative(window, {
      cacheDirectory: 'CACHE',
      App: { addListener: async (name, fn) => { window.androidEvents[name] = fn; } },
      Filesystem: { mkdir: async () => {}, readdir: async () => ({ files: [] }) },
      GearBunny: { takeShared: async () => ({ available: false }) },
      LocalNotifications: {
        addListener: async () => {},
        checkPermissions: async () => ({ display: 'prompt' })
      },
      Geolocation: {}, Share: {}
    });
    location.hash = '#/gobunnies/wallet';
  });
  await page.locator('[data-gbc-field="vault-pass"]').fill('synthetic-wallet-passphrase');
  await page.locator('[data-gbc-field="vault-pass2"]').fill('synthetic-wallet-passphrase');
  await page.getByRole('button', { name: 'Create encrypted wallet' }).click();
  await expect(page.getByText('Unlocked on this device', { exact: true })).toBeVisible();
  await page.locator('[data-gbc-field="record-title"]').fill('Synthetic race pass');
  await page.locator('[data-gbc-field="record-notes"]').fill('Synthetic private note');
  await page.locator('[data-gbc-field="record-remind"]').uncheck();
  await page.getByRole('button', { name: 'Encrypt and save' }).click();
  await expect(page.getByText('Synthetic race pass', { exact: true })).toBeVisible();
  const boxes = await page.evaluate(() => new Promise((resolve, reject) => {
    const request = indexedDB.open('go-bunnies-secure-v1', 1);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const query = request.result.transaction('records').objectStore('records').getAll();
      query.onsuccess = () => { request.result.close(); resolve(JSON.stringify(query.result)); };
    };
  }));
  expect(boxes).not.toContain('Synthetic race pass');
  expect(boxes).not.toContain('Synthetic private note');
  await page.clock.install({ time: new Date('2026-12-13T06:00:00Z') });
  await page.clock.pauseAt(new Date('2026-12-13T06:00:01Z'));
  await page.evaluate(() => window.androidEvents.appStateChange({ isActive: false }));
  await page.clock.fastForward(29999);
  await expect(page.getByText('Synthetic race pass', { exact: true })).toBeVisible();
  await page.evaluate(() => window.androidEvents.appStateChange({ isActive: true }));
  await page.locator('[data-gbc-field="record-title"]').fill('Draft survives short picker');
  await page.evaluate(() => window.dispatchEvent(new Event('gearbunnyPause')));
  await page.clock.fastForward(1000);
  await page.evaluate(() => window.dispatchEvent(new Event('gearbunnyResume')));
  await expect(page.locator('[data-gbc-field="record-title"]')).toHaveValue('Draft survives short picker');
  await page.evaluate(() => window.androidEvents.appStateChange({ isActive: false }));
  await page.clock.fastForward(30000);
  await expect(page.getByRole('button', { name: 'Unlock', exact: true })).toBeVisible();
  await expect(page.getByText('Synthetic race pass', { exact: true })).toHaveCount(0);
  await page.locator('[data-gbc-field="vault-pass"]').fill('synthetic-wallet-passphrase');
  await page.getByRole('button', { name: 'Unlock', exact: true }).click();
  await expect(page.getByText('Synthetic race pass', { exact: true })).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event('gearbunnyLock')));
  await expect(page.getByRole('button', { name: 'Unlock', exact: true })).toBeVisible();
  // All shell resources come from the APK asset server, with no network dependency.
  await page.route('https://**', route => route.abort());
  await page.reload();
  await expect(page.getByRole('button', { name: 'Unlock', exact: true })).toBeVisible();
  expect(await page.title()).toContain('Gear Bunny');
  expect(errors).toEqual([]);
});
