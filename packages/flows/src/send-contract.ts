import { route, zId } from '@buffcore/contracts';
import { z } from 'zod';
import {
  DATA_MAX,
  isDataName,
  isDataText,
  SEND_PER_MINUTE,
  SEND_STATUSES,
} from './send-vocabulary.ts';

/** Her product's key, as the events route takes it (C-009): in the body. */
const key = z.string().min(8).max(100);

/** A fact her email may use (C-135's rules): a number, yes or no, or one line of text, a link only when https. */
const value = z.union([
  z.number(),
  z.boolean(),
  z.string().refine(isDataText, {
    message: 'A fact of up to 200 characters on one line; a link only when it is https',
  }),
]);

const answer = z.object({ id: zId, status: z.enum(SEND_STATUSES) });

const PUBLIC = {
  access: 'public',
  // Her product sends a few a second at most; a guesser is slowed to this. Each key is held to it too.
  limit: { tries: SEND_PER_MINUTE, seconds: 60 },
  closedBecause: 'Her product calls it with its own key; machines and the AI never do',
} as const;

export const sendOne = route({
  method: 'POST',
  path: '/v1/ext/flows/send',
  body: z.object({
    key,
    /** A transactional template: its ID, or its name. */
    template: z.string().trim().min(1).max(100),
    to: z.object({
      email: z.string().trim().max(320).pipe(z.email()),
      name: z.string().trim().max(200).optional(),
    }),
    /** What fills its variables beyond the person and her business: lower case with underscores. */
    data: z
      .record(
        z.string().refine(isDataName, {
          message: 'Lower case with underscores, and never a message, a body or a note',
        }),
        value,
      )
      .refine((all) => Object.keys(all).length <= DATA_MAX)
      .default({}),
    /** Her product's own key for this email: the same one within 24 hours sends nothing again. */
    idempotencyKey: z.string().trim().min(1).max(100),
  }),
  response: answer,
  name: 'send_one',
  description:
    'Send one email from her product (C-137): a receipt, a sign-in code, a reset or "your export is ready", by her product\'s key in the body, the template (its ID or name), the person (email, and a name) and the data that fills it. Only a transactional template: one for marketing, a newsletter or an update answers 422, so consent is never gone around. The key, the template and a variable with no value and no fallback each answer 422 at once, naming what is wrong. Otherwise the person is matched by email or added with no marketing consent, the request is kept and the answer is its ID and queued; the worker sends it within about a minute with the product\'s own authority, through the gate as transactional (cost and spam signals apply; consent and quiet hours do not). The same idempotencyKey within 24 hours answers the first answer and keeps nothing again. 300 calls a minute for each key.',
  carries: ['contact', 'content'],
  ...PUBLIC,
});

export const sendStatus = route({
  method: 'POST',
  path: '/v1/ext/flows/send/status',
  body: z.object({ key, id: zId }),
  response: answer.extend({
    /** Why it is held or was not sent, in plain words in the caller's language; empty otherwise. */
    why: z.string(),
  }),
  name: 'send_status',
  description:
    "Where one email her product asked for stands (C-137), by its key and the ID the send answered: queued, sent, held (with why: the balance, a spam signal; it is tried again for a day) or skipped (with why: no address, a refusal such as someone's own address, or a day passed without it going). A wrong key, or an ID that is not this workspace's, answers 404.",
  ...PUBLIC,
});

/** One email her product sent someone, as their page and Sent list it. */
export const productSend = z.object({
  id: zId,
  personId: zId,
  template: z.object({ id: zId, name: z.string() }),
  /** Who it went to, by name (else their address), as `contacts` says it now; none once forgotten. */
  to: z.string().nullable(),
  /** The address it went from: its template's line, else the workspace's own; empty when none. */
  from: z.string(),
  /** Its subject and words as they went: the version it used, filled from her data and the person. */
  subject: z.string(),
  body: z.string(),
  status: z.enum(SEND_STATUSES),
  /** Why it waits or did not go, in plain words; empty otherwise. */
  why: z.string(),
  /** Held for her balance: the way to add money. */
  balance: z.boolean(),
  messageId: zId.nullable(),
  /** What the call carried to fill it (C-144): a template's preview fills from her product's last send. */
  data: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])),
  at: z.iso.datetime(),
});

export const listProductSends = route({
  method: 'GET',
  path: '/v1/ext/flows/send/sent',
  query: z.object({
    /** One person's; every one's when left out. */
    person: zId.optional(),
    /** One template's (C-144); every template's when left out. */
    template: zId.optional(),
    limit: z.coerce.number().int().min(1).max(100).default(50),
  }),
  response: z.object({ items: z.array(productSend) }),
  name: 'list_product_sends',
  description:
    "The emails her product sent with one call (C-137), newest first, one person's or everyone's, or one template's: the template, where each stands and why it waits, the message channels sent, and the data the call carried. Use it for a person's Recent, the inbox's Sent and a template's preview (C-144).",
  audit: 'sensitive-read',
  carries: ['contact'],
  closedBecause: 'Read by the owner in the app',
});
