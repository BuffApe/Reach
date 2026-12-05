import { route } from '@buffcore/contracts';
import { z } from 'zod';

/** What Sent shows when it opens (C-144): her team's, her product's, or everything (`null`). */
export const SENT_KINDS = ['team', 'product'] as const;
export type SentKind = (typeof SENT_KINDS)[number];

export const sentView = z.object({ opensOn: z.enum(SENT_KINDS).nullable() });

const CLOSED = "A member's own way of opening Sent; machines and the AI cannot call it";

export const getSentView = route({
  method: 'GET',
  path: '/v1/ext/conversations/sent-view',
  response: sentView,
  name: 'get_sent_view',
  description:
    "Read how Sent opens for the signed-in member: on her team's emails, on her product's, or on everything sent (null), until she makes another her default. Everyone has their own, a watcher too. Use it when Sent opens.",
  closedBecause: CLOSED,
});

export const setSentView = route({
  method: 'PUT',
  path: '/v1/ext/conversations/sent-view',
  body: sentView,
  response: sentView,
  name: 'set_sent_view',
  action: { risk: 'low' },
  description:
    "Make how Sent opens the signed-in member's own default: on her team's emails, on her product's, or on everything sent (null). It changes nothing anyone else sees, and Sent still holds everything sent. Use it when she checks or unchecks \"Open Sent like this each time\".",
  closedBecause: CLOSED,
});
