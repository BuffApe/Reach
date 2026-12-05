import { test as base } from '@playwright/test';
import { isLoopback } from './environment.ts';
import { isTurnstileScript, turnstileStub } from './turnstile.ts';

export { expect } from '@playwright/test';

export const test = base.extend<{ localBrowser: undefined }>({
  localBrowser: [
    async ({ page, context }, use, testInfo) => {
      const consoleLines: string[] = [];
      page.on('console', (message) => consoleLines.push(`[${message.type()}] ${message.text()}`));
      page.on('pageerror', (error) => consoleLines.push(`[pageerror] ${error.message}`));

      await context.route('**/*', (route) => {
        const url = new URL(route.request().url());
        if (isTurnstileScript(url)) {
          return route.fulfill({ contentType: 'text/javascript', body: turnstileStub });
        }
        return isLoopback(url.hostname) ? route.continue() : route.abort('blockedbyclient');
      });
      await use(undefined);
      if (testInfo.status !== testInfo.expectedStatus) {
        await testInfo.attach('browser-console', {
          body: consoleLines.join('\n'),
          contentType: 'text/plain',
        });
      }
    },
    { auto: true },
  ],
});
