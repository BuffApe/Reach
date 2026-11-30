import { route } from '@buffcore/contracts';
import { readSite } from 'reach-extension/contract';
import { z } from 'zod';

/**
 * Read a business's website (C-002, journey 1 step 2). The answer is the extension's own: the
 * profile that was made, or `unreadable` with nothing charged, and the app then asks three questions.
 */
export const readWebsite = route({
  method: 'POST',
  path: '/v1/site/read',
  body: z.object({ url: z.string().trim().min(1).max(2048) }),
  response: readSite.response,
  name: 'read_website',
  description:
    'Read the website at an address a person gives and save what Reach understood about their business, or answer unreadable when the page cannot be read. Takes the address; answers the profile or unreadable.',
  carries: ['content'],
  closedBecause: "A member's own setup step, from the screen where they paste their website",
});
