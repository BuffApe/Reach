import { route, zId } from '@buffcore/contracts';
import { z } from 'zod';
import { FORWARD_PROVIDERS } from './vocabulary.ts';

const CLOSED = 'Other packages ask through `useAction`; machines and the AI do not reach it';

/**
 * Where forwarding into Reach stands (C-099): the address to forward to, Gmail's confirmation code once
 * its email reached it, how the test email went, and the line, once kept. No password is in it.
 */
export const forwarding = z.object({
  /** Her Reach address: where her mailbox forwards to. */
  reach: z.string(),
  /** The code in Gmail's confirmation for the mailbox asked about, once it reached Reach. */
  code: z.string().nullable(),
  /** The latest test email: not sent, sent and not back yet, or back through forwarding. */
  test: z.enum(['none', 'missing', 'arrived']),
  /** The line, once she kept it: its mailbox and whose it is, fixed as they were tested. */
  kept: z.object({ lineId: zId, from: z.string(), provider: z.enum(FORWARD_PROVIDERS) }).nullable(),
});

const mailbox = z.string().trim().min(1).max(320);

export const getForwarding = route({
  method: 'GET',
  path: '/v1/ext/channels/forwarding',
  query: z.object({ from: mailbox.optional() }),
  response: z.object({ forwarding }),
  name: 'get_forwarding',
  audit: 'sensitive-read',
  description:
    "Say where forwarding her Gmail or Outlook into Reach stands: the Reach address to forward to, Gmail's confirmation code once it reached that address (for the mailbox asked about), how the latest test email went, and the line once kept. Use it to show the three steps and to see the test come back.",
  carries: ['contact'],
  closedBecause: CLOSED,
});

export const testForwarding = route({
  method: 'POST',
  path: '/v1/ext/channels/forwarding/test',
  body: z.object({ from: mailbox }),
  response: z.object({ forwarding }),
  name: 'test_forwarding',
  description:
    "Send a test email from the Reach address to the mailbox she forwards from, so that it shows when forwarding works: it comes back to the Reach address through her provider's forwarding. It goes only where the Reach address may send, her own address, and no password is asked for. Use it when she taps Send a test email.",
  carries: ['contact'],
  closedBecause:
    'A real email goes out; it goes through the sending gate, which machines and the AI never skip',
});

export const keepForwarding = route({
  method: 'POST',
  path: '/v1/ext/channels/forwarding',
  body: z.object({ from: mailbox, provider: z.enum(FORWARD_PROVIDERS) }),
  response: z.object({ forwarding }),
  name: 'keep_forwarding',
  description:
    'Keep the Reach address as a line forwarded from her mailbox, once the latest test email to that mailbox came back. Refused before it did, and for another mailbox once one is kept. Keeping the same one again changes nothing. Use it when she taps Keep this line.',
  carries: ['contact'],
  closedBecause: CLOSED,
});
