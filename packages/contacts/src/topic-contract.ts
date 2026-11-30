import { route, zId } from '@buffcore/contracts';
import { z } from 'zod';
import { CLOSED, consentRow, standing } from './consent-contract.ts';
import { CONSENT_SOURCES, TOPIC_ABOUT_MAX, TOPIC_FROMS, TOPIC_NAME_MAX } from './vocabulary.ts';

const count = z.number().int().nonnegative();
const KEY = z.object({ key: z.string().min(1).max(64) });

/** A topic: its key, her words for it (none on a starter she has not renamed: the reader's language names it) and the line her people read. */
export const topic = z.object({
  key: z.string(),
  name: z.string().nullable(),
  about: z.string().nullable(),
  /** One of the three every business starts with: it can be renamed, never removed. */
  starter: z.boolean(),
});

/** A topic with how many agreed to it by email, and where that count comes from. */
export const topicRow = topic.extend({
  agreed: count,
  /** People who agreed to email and have not answered about this topic: who an ask may go to. */
  askable: count,
  /** Her import, her product's events, their own answers, or nobody yet. */
  from: z.enum(TOPIC_FROMS),
  /** When the answers that count came in (the latest), or none. */
  at: z.iso.datetime().nullable(),
});

/** One topic on one person's page: what they said about it on each channel. */
export const personTopic = topic.extend({ channels: z.array(consentRow) });

export const getTopics = route({
  method: 'GET',
  path: '/v1/ext/contacts/topics',
  response: z.object({ total: count, topics: z.array(topicRow) }),
  name: 'get_topics',
  description:
    'List her topics (the three she started with, then any she added) with how many people agreed to each by email, how many could be asked about it, and where the count comes from, and how many people there are in all. Someone agrees to a topic only when they agreed to email and said yes to that topic. Use it for the topics screen.',
  closedBecause: CLOSED,
});

export const getTopic = route({
  method: 'GET',
  path: '/v1/ext/contacts/topics/:key',
  params: KEY,
  response: z.object({
    topic: topicRow,
    total: count,
    /** The people who agreed, by name, with where each yes came from and when (at most five hundred). */
    people: z.array(
      z.object({
        id: zId,
        name: z.string(),
        source: z.enum(CONSENT_SOURCES),
        evidence: z.string(),
        at: z.iso.datetime(),
      }),
    ),
    /** The ask to people who agreed to email and have not answered about this topic. */
    ask: z.object({
      /** How many it would go to. */
      people: count,
      /** How many everyone else is, who it skips. */
      skipped: count,
      /** Some of them by name with where each stands and when (at most two hundred). */
      named: z.array(
        z.object({ id: zId, name: z.string(), state: standing, at: z.iso.datetime().nullable() }),
      ),
    }),
  }),
  name: 'get_topic',
  description:
    'Read one topic: who agreed to it by email, by name, with where each yes came from and when, how many there are, and the ask to the people who agreed to email but have not answered about it, with who it skips and why (they asked us to stop, said no, already said yes, or have not answered). Use it for the topic screen.',
  audit: 'sensitive-read',
  carries: ['contact'],
  closedBecause: CLOSED,
});

export const addTopic = route({
  method: 'POST',
  path: '/v1/ext/contacts/topics',
  body: z.object({
    name: z.string().trim().min(1).max(TOPIC_NAME_MAX),
    about: z.string().trim().max(TOPIC_ABOUT_MAX).default(''),
  }),
  response: z.object({ topic }),
  name: 'add_topic',
  action: { risk: 'low' },
  description:
    'Add a topic of her own, with the name her people will read and an optional line about it. Nobody is added to it: nobody has agreed until they say yes. Refused with a conflict when another topic goes by that name.',
  closedBecause: CLOSED,
});

export const changeTopic = route({
  method: 'PATCH',
  path: '/v1/ext/contacts/topics/:key',
  params: KEY,
  body: z.object({
    name: z.string().trim().max(TOPIC_NAME_MAX).optional(),
    about: z.string().trim().max(TOPIC_ABOUT_MAX).optional(),
  }),
  response: z.object({ topic }),
  name: 'change_topic',
  action: { risk: 'low' },
  description:
    'Change the name of a topic or the line her people read about it. A topic she added always has a name; a starter with no name keeps the one it came with. Nothing anyone agreed to changes.',
  closedBecause: CLOSED,
});

export const removeTopic = route({
  method: 'DELETE',
  path: '/v1/ext/contacts/topics/:key',
  params: KEY,
  response: z.object({ topic }),
  name: 'remove_topic',
  action: { risk: 'low' },
  description:
    'Remove a topic she added; the three she started with cannot be removed (a conflict). What people said about it stays on record, and restoring it brings it back as it was.',
  closedBecause: CLOSED,
});

export const restoreTopic = route({
  method: 'POST',
  path: '/v1/ext/contacts/topics/:key/restore',
  params: KEY,
  body: z.object({}),
  response: z.object({ topic }),
  name: 'restore_topic',
  action: { risk: 'low' },
  description:
    'Bring back a topic she just removed, with everything people said about it. Refused with a conflict when another topic has taken its name since.',
  closedBecause: CLOSED,
});
