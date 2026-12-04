// DEV ONLY — shared Playwright fixture.
// The app builds absolute URLs on the Cardly domain (https://cardly.briefnepal.com/…),
// so every request to that host is answered by the LOCAL dev server instead.
// This keeps tests on the code under test and never touches production.
const base = require('@playwright/test');

const LOCAL = 'http://127.0.0.1:8099';
const PROD = /^https?:\/\/cardly\.briefnepal\.com/;

exports.test = base.test.extend({
  context: async ({ context }, use) => {
    await context.route(PROD, async (route) => {
      const url = route.request().url().replace(PROD, LOCAL);
      try {
        const response = await route.fetch({ url, maxRedirects: 0 });
        await route.fulfill({ response });
      } catch (e) {
        // The page navigated away or the test ended while this request was in
        // flight. Nothing is waiting for it any more, so drop it quietly.
        await route.abort().catch(() => {});
      }
    });
    await use(context);
    await context.unrouteAll({ behavior: 'ignoreErrors' });
  },
});
exports.expect = base.expect;
exports.LOCAL = LOCAL;
