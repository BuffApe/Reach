import { route, zId } from '@buffcore/contracts';
import { z } from 'zod';
import { CLOSED } from './consent-contract.ts';
import { propValue } from './event-contract.ts';
import { EVENT_NAME, EVENT_PROPS_MAX, isPropName } from './vocabulary.ts';

export const recordStartEvent = route({
  method: 'POST',
  path: '/v1/ext/contacts/events/start',
  body: z.object({
    /** What happened, as Reach names it: `waitlist_joined`. */
    name: z.string().regex(EVENT_NAME),
    /** Where it came from: her waitlist (Stripe's are read on the worker, never sent here). */
    origin: z.literal('waitlist'),
    /** The waitlist it came from. */
    source: zId,
    /** What makes it one: the same ref again is kept once and starts nothing. */
    ref: z.string().trim().min(1).max(200),
    personId: zId,
    /** Whether the person was added by what started it. */
    created: z.boolean().default(false),
    properties: z
      .record(z.string().refine(isPropName), propValue)
      .refine((all) => Object.keys(all).length <= EVENT_PROPS_MAX)
      .default({}),
  }),
  response: z.object({ kept: z.boolean() }),
  name: 'record_start',
  action: { risk: 'low' },
  description:
    'Record an event from her waitlist about a person already added (C-136: `waitlist_joined` once they confirm a place, with `position`, `waitlist` and `referred_by`), so the flows that are on for it start on the worker, like an event her product sent. The same ref twice is kept once. Answers whether it was new. Used by the waitlist; a person never calls it.',
  carries: ['contact'],
  closedBecause: CLOSED,
});
