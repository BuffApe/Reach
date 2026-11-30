import { route } from '@buffcore/contracts';
import { z } from 'zod';
import { CLOSED } from './consent-contract.ts';

const email = z.string().trim().min(1).max(320);

/** Whether the team said mail from an address is not spam (C-112). */
export const isNotSpam = route({
  method: 'GET',
  path: '/v1/ext/contacts/not-spam',
  query: z.object({ email }),
  response: z.object({ notSpam: z.boolean() }),
  name: 'is_not_spam',
  description:
    "Ask whether the team marked an email address as not spam, so mail from it comes into the inbox whatever the provider's checks say. An address nobody marked answers false; one written another way (Gmail dots, a +tag) counts as the same address. Use it when mail arrives.",
  audit: 'sensitive-read',
  carries: ['contact'],
  closedBecause: CLOSED,
});

/** The team says mail from an address is not spam. */
export const markNotSpam = route({
  method: 'POST',
  path: '/v1/ext/contacts/not-spam',
  body: z.object({ email }),
  response: z.object({ notSpam: z.literal(true) }),
  name: 'mark_not_spam',
  action: { risk: 'low' },
  description:
    'Mark an email address as not spam: its later mail comes into the inbox whatever the provider checks say. The address becomes a contact with consent unknown if nobody held it yet; it asks nothing of them. Marking it twice changes nothing. Use it when someone moves a mail out of Spam.',
  carries: ['contact'],
  closedBecause: CLOSED,
});
