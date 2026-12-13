const { test, expect } = require('@playwright/test');
const AxeBuilder = require('@axe-core/playwright').default;

async function sample(page) {
  await page.goto('/');
  await page.getByRole('button', { name: /Explore a sample shed/ }).click();
  await expect(page.getByRole('heading', { name: 'What matters now' })).toBeVisible();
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
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) {
      await new Promise(resolve => navigator.serviceWorker.addEventListener('controllerchange', resolve, { once: true }));
    }
  });
  const cached = await page.evaluate(async () => {
    const cache = await caches.open('gearbunny-2026-12-12e');
    return Promise.all(['/index.html', '/app.css?v=2026-12-12e', '/js/core.js?v=2026-12-12e'].map(url => cache.match(url).then(Boolean)));
  });
  expect(cached).toEqual([true, true, true]);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'What matters now' })).toBeVisible();
  await page.getByRole('link', { name: 'Open hub' }).click();
  await expect(page.getByText('One calm place for the activity')).toBeVisible();
  expect(errors).toEqual([]);
});
