import { route, zId } from '@buffcore/contracts';
import { z } from 'zod';

/** The same closed door as the results: read in the app and asked by key; never a machine or the AI. */
const CLOSED =
  "An update's replies are the owner's own, read in the app and asked of by other packages; machines and the AI do not";

/** What a reply was taken as (C-023): a stop or an unsubscribe honored at once, or a conversation. */
export const REPLY_KINDS = ['unsubscribe', 'stop', 'conversation'] as const;

export const findUpdate = route({
  method: 'GET',
  path: '/v1/ext/flows/update-of-message',
  query: z.object({ messageId: zId }),
  response: z.object({
    /** The update whose email this was, or none: a message that is no update's copy. */
    update: z.object({ id: zId, subject: z.string() }).nullable(),
    betaFeedback: z.boolean().optional(),
  }),
  name: 'find_update',
  description:
    "Which update an email it sent was a copy of, by `channels`' own ID for the message: the update's ID and its subject, or none for a message that is no update's. Other packages ask it so a reply can say what it answered.",
  closedBecause: CLOSED,
});

export const getUpdateReplies = route({
  method: 'GET',
  path: '/v1/ext/flows/updates/:id/replies',
  params: z.object({ id: zId }),
  response: z.object({
    replies: z.array(
      z.object({
        id: zId,
        name: z.string(),
        kind: z.enum(REPLY_KINDS),
        /** What they wrote, the first line. */
        words: z.string(),
        at: z.iso.datetime(),
        /** The conversation it became; none for an unsubscribe or a stop, which open nothing. */
        threadId: zId.nullable(),
      }),
    ),
  }),
  name: 'get_update_replies',
  description:
    "The replies to a sent update, oldest first, each by name with its words and what it was taken as: an unsubscribe or a stop honored at once, or a conversation in the inbox (its ID, to open it). Asked of conversations by key; without it there are none. Answers 404 for an update that is not this workspace's.",
  closedBecause: CLOSED,
});
