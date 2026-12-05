import { route, zId } from '@buffcore/contracts';
import { z } from 'zod';
import { CLOSED } from './consent-contract.ts';
import {
  LINK_BUSINESS_MAX,
  LINK_MESSAGE_MAX,
  LINK_STATES,
  LINK_TOKEN_MAX,
  LINK_TOKEN_MIN,
} from './vocabulary.ts';

/** Her people reach these without signing in; the token in the address is the whole key to one person. */
const PUBLIC = {
  access: 'public',
  // A guesser is slowed to this; a person opening their own link never gets near it.
  limit: { tries: 60, seconds: 60 },
  closedBecause:
    "A business's own person opens it from an email with the link's token; machines and the AI never do",
} as const;

const TOKEN = z.object({ token: z.string().min(LINK_TOKEN_MIN).max(LINK_TOKEN_MAX) });

/** One of her topics on a person's page: its words (none on a starter she has not renamed) and whether they get it. */
export const linkTopic = z.object({
  key: z.string(),
  name: z.string().nullable(),
  about: z.string().nullable(),
  starter: z.boolean(),
  on: z.boolean(),
});

/**
 * What a person's page shows for their link: choosing (`open`), asked us to stop (`stopped`), a link
 * that is out of date (`expired`), or one that was never ours (`unknown`, which names nobody and
 * nothing). Every call answers it, and none says more for an unknown token than for any other.
 */
export const linkPage = z.object({
  state: z.enum(LINK_STATES),
  /** The business's name as its sender knew it; empty for an unknown link. */
  business: z.string(),
  /** The address these emails go to; empty for an unknown link. */
  email: z.string(),
  /** How many days a link works. */
  days: z.number().int().positive(),
  topics: z.array(linkTopic),
  /** The topics a double opt-in link says yes to (by key); none on a footer's link. */
  confirms: z.array(z.string()),
  /** Whether they confirmed with this link. */
  confirmed: z.boolean(),
});

export const getLink = route({
  method: 'GET',
  path: '/v1/ext/contacts/pages/:token',
  params: TOKEN,
  ...PUBLIC,
  response: linkPage,
  name: 'get_link',
  description:
    "Read the page a business's own person opens from an email: the business's name, their address, each of her topics and whether they get it, and whether the link works. Nothing changes. An unknown link answers the state unknown and nothing else.",
  carries: ['contact'],
});

export const saveLink = route({
  method: 'POST',
  path: '/v1/ext/contacts/pages/:token/topics',
  params: TOKEN,
  body: z.object({ on: z.array(z.string().min(1).max(64)).max(200) }),
  ...PUBLIC,
  response: linkPage,
  name: 'save_link',
  description:
    'Save the topics a person chose on their page: the ones listed are the ones they want, and each change is written down with the page as its source, at once. Choosing a topic is a yes to email. Nothing is written for a link that is out of date, unknown, or whose person asked us to stop.',
  carries: ['contact'],
});

export const stopLink = route({
  method: 'POST',
  path: '/v1/ext/contacts/pages/:token/stop',
  params: TOKEN,
  body: z.object({}),
  ...PUBLIC,
  response: linkPage,
  name: 'stop_link',
  description:
    'Stop everything for the person a link belongs to: email and texts, every topic, written down with the page as its source and honored on the next send. A link that is out of date still stops, because a stop is never refused for age.',
  carries: ['contact'],
});

export const undoLink = route({
  method: 'POST',
  path: '/v1/ext/contacts/pages/:token/undo',
  params: TOKEN,
  body: z.object({}),
  ...PUBLIC,
  response: linkPage,
  name: 'undo_link',
  description:
    'Take back a stop the person made on their page: each channel goes back to what they last said before it, and their topics with it. A stop that did not come from their page, or a link that is out of date, changes nothing.',
  carries: ['contact'],
});

export const unsubscribeLink = route({
  method: 'POST',
  path: '/v1/ext/contacts/pages/:token/unsubscribe',
  params: TOKEN,
  query: z.object({ topic: z.string().min(1).max(64).optional() }),
  // RFC 8058's body is `List-Unsubscribe=One-Click`: what the mailbox posts is not read, the address is enough.
  body: z.unknown(),
  ...PUBLIC,
  response: z.object({ ok: z.literal(true) }),
  name: 'unsubscribe_link',
  description:
    "The mailbox's own Unsubscribe button (RFC 8058 one-click), posted to the address in a marketing or update email's List-Unsubscribe header: the person is taken off that email's topic at once, with no page, or off email altogether when it has none. Answers ok for every token, an unknown one included, so a guesser learns nothing.",
  carries: ['contact'],
});

export const confirmLink = route({
  method: 'POST',
  path: '/v1/ext/contacts/pages/:token/confirm',
  params: TOKEN,
  body: z.object({}),
  ...PUBLIC,
  response: linkPage,
  name: 'confirm_link',
  description:
    'Confirm a double opt-in: the person opened the link from the email they were sent, so their yes to email and to the topics the link names is written down with the page as its source. Opening a link in a mail reader writes nothing; the page does it. It never overrides a stop, and the same link twice writes nothing the second time.',
  carries: ['contact'],
});

export const makeLink = route({
  method: 'POST',
  path: '/v1/ext/contacts/links',
  body: z.object({
    id: zId,
    /** The business's name as the sender knows it, so the page can carry it. */
    business: z.string().trim().min(1).max(LINK_BUSINESS_MAX),
    /** The message the link goes in (data, never a sentence). */
    message: z.string().trim().max(LINK_MESSAGE_MAX).default(''),
    /** For a double opt-in: the topics (by key) the person is asked to say yes to. */
    confirms: z.array(z.string().min(1).max(64)).max(50).default([]),
    /** The topic the email is about (C-139): the one its one-click unsubscribe takes them off. */
    topic: z.string().min(1).max(64).optional(),
  }),
  response: z.object({
    /** Shown once: nothing keeps it but a hash. */
    token: z.string(),
    /** The page to choose topics or stop, and the page that says "you're confirmed". */
    path: z.string(),
    confirmPath: z.string(),
    /** The API's address a mailbox's Unsubscribe button posts to (RFC 8058), for the List-Unsubscribe header. */
    oneClickPath: z.string(),
  }),
  noReplay: true,
  name: 'preference_link',
  action: { risk: 'low' },
  flow: true,
  description:
    "Make the link for one person and one message: a random token, kept only as a hash, that opens their page to choose topics or stop everything, and their confirmation page when the topics to confirm are given, and the one-click address a mailbox's Unsubscribe button posts to, for the email's topic when one is given. The token is in the answer once. Every marketing email's footer asks for one, and so does a double opt-in email. It works for 90 days.",
  closedBecause: CLOSED,
});
