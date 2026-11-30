import { defineModule } from '@buffcore/server';
import { z } from 'zod';
import { routes } from './routes.ts';

/**
 * Reads a business's website for the `reach` extension (C-002). It is the app's own, not the
 * extension's: a website can be any address, and an extension may call only the hosts it is
 * granted. It fetches with its own guards and hands the page's text to `reach`. When BuffCore
 * offers a guarded fetch of a public page, the read moves into the extension and this goes away.
 */
export default defineModule({
  key: 'site_read',
  description:
    "Reads a business's website for Reach: fetches the page only when it is a public http or https address (private, loopback and link-local addresses refused, every redirect checked, time and size limited, text only, no cookies) and hands its text to the reach extension. In development and tests a fake reader serves the seeded sites and nothing reaches the internet.",
  scope: 'app',
  settings: z.object({ reader: z.enum(['live', 'fake']).default('live') }),
  routes,
});
