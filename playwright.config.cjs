const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({
  testDir: './tests',
  testMatch: ['browser.spec.cjs', 'android-browser.spec.cjs'],
  forbidOnly: true,
  retries: 0,
  use: {
    baseURL: 'http://127.0.0.1:8765',
    browserName: 'chromium',
    ...(process.env.CHROMIUM_PATH ? { launchOptions: { executablePath: process.env.CHROMIUM_PATH } } : {})
  },
  webServer: {
    command: 'npm run preview',
    url: 'http://127.0.0.1:8765',
    reuseExistingServer: false
  }
});
