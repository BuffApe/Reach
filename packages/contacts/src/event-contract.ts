import { route, zId } from '@buffcore/contracts';
import { z } from 'zod';
import { CLOSED } from './consent-contract.ts';
import {
  EVENT_NAME,
  EVENT_PROP_NAME,
  EVENT_PROP_TEXT,
  EVENT_PROPS_MAX,
  EVENT_SAYS,
} from './vocabulary.ts';

/** Her product, as the screen shows it: its name and the end of its key, never the key. */
export const eventSource = z.object({
  id: zId,
  name: z.string(),
  /** The last characters of its key, to tell it apart. */
  hint: z.string(),
  createdAt: z.iso.datetime(),
});

/** What an event said about each channel, as it was sent; a channel it did not name is left out. */
const said = z.object({
  email: z.enum(EVENT_SAYS).optional(),
  text: z.enum(EVENT_SAYS).optional(),
});

/** One event received: who it was about (a name, or the email when there is none; none for a test), what it said about consent, and when. */
export const eventRow = z.object({
  id: zId,
  name: z.string(),
  who: z.string().nullable(),
  said: said.nullable(),
  test: z.boolean(),
  at: z.iso.datetime(),
});

const propValue = z.union([z.number(), z.boolean(), z.string().regex(EVENT_PROP_TEXT)]);

export const getEvents = route({
  method: 'GET',
  path: '/v1/ext/contacts/events',
  response: z.object({ source: eventSource.nullable(), events: z.array(eventRow) }),
  name: 'get_events',
  audit: 'sensitive-read',
  description:
    "Read the key her product sends events with (its name and the end of the key, never the key) and the last events it sent, newest first, each with its name, who it was about, what it said about consent and when; source is empty when she has no key yet. Use it for the screen of her product's events.",
  carries: ['contact'],
  closedBecause: CLOSED,
});

export const hasSignUps = route({
  method: 'GET',
  path: '/v1/ext/contacts/events/sign-ups',
  response: z.object({ connected: z.boolean() }),
  name: 'has_sign_ups',
  description:
    'Say whether the workspace’s active product key has received a real sign-up event. Used before a welcome series can be turned on.',
  closedBecause: CLOSED,
});

export const eventFacts = route({
  method: 'GET',
  path: '/v1/ext/contacts/events/facts',
  query: z.object({
    name: z.enum(['note_created', 'order_paid']),
    ids: z
      .string()
      .max(3700)
      .refine((ids) => z.array(zId).min(1).max(100).safeParse(ids.split(',')).success)
      .optional(),
  }),
  response: z.object({ connected: z.boolean(), people: z.array(zId) }),
  name: 'event_facts',
  carries: ['contact'],
  audit: 'sensitive-read',
  description:
    'Check for a real product event on the active key, or find which requested people had that event.',
  closedBecause: 'Workspace playbooks use these facts to decide when to stop.',
});

export const createEventSource = route({
  method: 'POST',
  path: '/v1/ext/contacts/events/source',
  body: z.object({ name: z.string().trim().min(1).max(100) }),
  response: z.object({ source: eventSource, key: z.string() }),
  noReplay: true,
  name: 'create_event_source',
  action: { risk: 'high' },
  description:
    'Make the key her product sends events with, named for the product. The answer holds the key itself, once: nothing keeps it but a hash, so it cannot be shown again. Refused while a key works; revoke it first to make another.',
  closedBecause: CLOSED,
});

export const revokeEventSource = route({
  method: 'DELETE',
  path: '/v1/ext/contacts/events/source',
  response: z.object({ source: eventSource.nullable() }),
  name: 'revoke_event_source',
  action: { risk: 'high' },
  description:
    "Stop her product's key at once: its next event is refused. Answers the key that was stopped, or nothing when she had none.",
  closedBecause: CLOSED,
});

export const sendTestEvent = route({
  method: 'POST',
  path: '/v1/ext/contacts/events/test',
  body: z.object({}),
  response: z.object({ event: eventRow }),
  name: 'send_test_event',
  action: { risk: 'low' },
  description:
    'Record a test event on her key, so she can see it arrive in the list. It is about nobody: it adds no person, writes no consent and starts nothing. Refused when she has no key.',
  closedBecause: CLOSED,
});

export const receiveEvent = route({
  method: 'POST',
  path: '/v1/ext/contacts/events',
  access: 'public',
  // A product sends a few a second at most; a guesser is slowed to this.
  limit: { tries: 300, seconds: 60 },
  body: z.object({
    /** Her product's key: it says whose events these are. */
    key: z.string().min(8).max(100),
    /** What happened, as her product names it: `signed_up`, `order_paid`. */
    name: z.string().regex(EVENT_NAME),
    /** When it happened; now when left out, and never later than now. */
    at: z.iso.datetime().optional(),
    person: z.object({
      name: z.string().trim().max(200).optional(),
      email: z.string().trim().max(320).pipe(z.email()).optional(),
      phone: z.string().trim().min(1).max(40).optional(),
      /** Their time zone, when the product knows it: used before any guess. */
      zone: z.string().trim().min(1).max(64).optional(),
    }),
    /**
     * What the person said about each channel: a sign-up should say. It is never assumed, so an event
     * that leaves it out keeps the person with no answer, and a person with none is never emailed.
     */
    consent: z
      .object({ email: z.enum(EVENT_SAYS).optional(), text: z.enum(EVENT_SAYS).optional() })
      .optional(),
    /** Names and short words, numbers and yes or no; never free text. */
    properties: z
      .record(z.string().regex(EVENT_PROP_NAME), propValue)
      .refine((all) => Object.keys(all).length <= EVENT_PROPS_MAX)
      .default({}),
  }),
  response: z.object({ id: zId, personId: zId, created: z.boolean() }),
  name: 'receive_event',
  description:
    'Take an event from her product, with its key in the body: a person who signed up, paid, or turned email off. The person is added or matched by their email address or phone number, a time zone sent with the event is used first, and what the event says about consent is written down with the event as its source. A stop counts on every channel and nothing undoes it. An event that says nothing about consent keeps the person with no answer; nothing is ever a yes by default. Answers the event and the person.',
  carries: ['contact'],
  closedBecause: 'Her product calls it with its own key; machines and the AI never do',
});
