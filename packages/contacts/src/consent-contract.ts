import { route, zId } from '@buffcore/contracts';
import { z } from 'zod';
import { CONSENT_CHANNELS, CONSENT_SOURCES, CONSENT_STATES } from './vocabulary.ts';

/** Who may call what the contacts routes offer: people and other packages, never a machine or the AI. */
export const CLOSED = 'People and other packages use it; machines and the AI cannot call it';

/** What consent reads as: what they said, or that they have not answered. Never a yes by default. */
export const standing = z.enum([...CONSENT_STATES, 'unknown']);

/** What a person last said about one channel, where it came from and when; empty when they have not answered. */
export const consentRow = z.object({
  channel: z.enum(CONSENT_CHANNELS),
  state: standing,
  source: z.enum(CONSENT_SOURCES).nullable(),
  /** The file or the message that said it. */
  evidence: z.string().nullable(),
  at: z.iso.datetime().nullable(),
});

const count = z.number().int().nonnegative();

export const getConsent = route({
  method: 'GET',
  path: '/v1/ext/contacts/consent',
  response: z.object({
    total: count,
    /** How many people stand at each answer, for each channel. */
    channels: z.array(
      z.object({
        channel: z.enum(CONSENT_CHANNELS),
        agreed: count,
        notAgreed: count,
        stopped: count,
        unknown: count,
      }),
    ),
    /** The ask to people who have not answered about email, and who it never goes to. */
    ask: z.object({
      /** People with an email address who have not answered. */
      people: count,
      /** People who asked us to stop, and when: never asked. */
      skipped: z.array(z.object({ id: zId, name: z.string(), at: z.iso.datetime() })),
    }),
  }),
  name: 'get_consent',
  description:
    'Count the people in the workspace by what they said about each channel (agreed, said no, asked us to stop, or has not answered), and say how many have not answered about email and so may be asked, and who asked us to stop and is never asked. Use it for the consent screen.',
  audit: 'sensitive-read',
  carries: ['contact'],
  closedBecause: CLOSED,
});

export const canSend = route({
  method: 'GET',
  path: '/v1/ext/contacts/can-send',
  query: z.object({
    id: zId,
    channel: z.enum(CONSENT_CHANNELS),
    /** The topic the message is about (one of her topics' keys); none for a reply or a transactional message. */
    topic: z.string().trim().min(1).max(64).optional(),
  }),
  response: z.object({ allowed: z.boolean(), state: standing }),
  name: 'can_send',
  flow: true,
  description:
    'Say whether a person may be sent to on a channel (email or text): only when they agreed to it and have not asked us to stop. Give the topic (a key from get_topics) when the message is about one: then they must also have agreed to that topic, and a stop from everything covers every topic. Someone who has not answered, who said no, or who is not known here is not allowed, nor is a topic that is not one of hers. A message with no topic is a reply or a transactional message. A merged person answers as the one they were merged into. Every send asks this first.',
  closedBecause: CLOSED,
});
