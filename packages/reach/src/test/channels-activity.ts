import { route, zId } from '@buffcore/contracts';
import { BUFFCORE_VERSION, defineExtension, handle } from '@buffcore/server';
import { z } from 'zod';

/** What a stand-in `channels` answers for one workspace (C-128). */
export interface Activity {
  accountId: string;
  lines: number;
  lastSent: string | null;
  lastReceived: string | null;
}

const listWorkspaceActivity = route({
  method: 'GET',
  path: '/v1/ext/channels/admin/activity',
  response: z.object({
    items: z.array(
      z.object({
        accountId: zId,
        lines: z.number().int(),
        lastSent: z.string().nullable(),
        lastReceived: z.string().nullable(),
      }),
    ),
  }),
  roles: ['owner'],
  name: 'list_workspace_activity',
  description:
    'A stand-in for channels: the counts and times of each workspace, as a test sets them, for the console list.',
  closedBecause: 'A test stand-in, asked only through `useAction`',
});

/**
 * A stand-in for `channels` that answers what the console's list asks of it (C-128): the activity a
 * test puts in `answer.items`. It also declares the status event Reach listens to, so Reach starts.
 */
export const answer: { items: Activity[] } = { items: [] };

/** What a stand-in `channels` counted for the sending page (C-130): one row for each workspace and day. */
export interface Counted {
  accountId: string;
  day: string;
  sent: number;
  bounced: number;
  complained: number;
}
export const counted: { items: Counted[]; asked: object[] } = { items: [], asked: [] };

const listSendingCounts = route({
  method: 'GET',
  path: '/v1/ext/channels/admin/sending',
  query: z.object({ from: z.string(), zone: z.string() }),
  response: z.object({
    items: z.array(
      z.object({
        accountId: zId,
        day: z.string(),
        sent: z.number().int(),
        bounced: z.number().int(),
        complained: z.number().int(),
      }),
    ),
  }),
  roles: ['owner', 'support'],
  name: 'list_sending_counts',
  description:
    'A stand-in for channels: the emails each workspace sent and bounced by day, as a test sets them.',
  closedBecause: 'A test stand-in, asked only through `useAction`',
});

export const channelsActivity = defineExtension({
  key: 'channels',
  description:
    'A stand-in for the channels package: the status event, and the activity of each workspace as a test sets it.',
  requires: { buffcore: BUFFCORE_VERSION },
  reads: [],
  hosts: [],
  offers: ['channels.list_workspace_activity', 'channels.list_sending_counts'],
  routes: [
    handle(listWorkspaceActivity, async () => ({ items: answer.items })),
    handle(listSendingCounts, async ({ query }) => {
      counted.asked.push(query);
      return { items: counted.items };
    }),
  ],
  events: {
    'channels.message_status': {
      subject: 'message',
      props: {
        account: 'id',
        channel: ['email', 'phone', 'push', 'in_app'],
        direction: ['out', 'in'],
        status: ['queued', 'sent', 'delivered', 'bounced', 'complained', 'received'],
      },
    },
  },
});
