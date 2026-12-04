// DEV ONLY — Playwright config for local Cardly tests. Never deployed.
const { defineConfig } = require('@playwright/test');
const path = require('path');

module.exports = defineConfig({
  testDir: './e2e',
  globalSetup: require.resolve('./global-setup'),
  timeout: 30000,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:8099',
    browserName: 'chromium',
  },
  webServer: {
    command: 'php -S 127.0.0.1:8099 -t . tests/dev/router.php',
    cwd: path.resolve(__dirname, '..'),
    url: 'http://127.0.0.1:8099/',
    reuseExistingServer: true,
    timeout: 20000,
    stdout: 'ignore',
    stderr: 'ignore',
    env: { CARDLY_DOMAIN: 'cardly.briefnepal.com' },
  },
});
