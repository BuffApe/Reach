import { route, zId } from '@buffcore/contracts';
import { BUFFCORE_VERSION, defineExtension, handle, notFound } from '@buffcore/server';
import { z } from 'zod';

/** What a stand-in `flows` answers to the sending page (C-130), as each test sets it. */
export interface Held {
  accountId: string;
  held: { consent: number; fatigue: number; spam: number; cost: number };
  days: { day: string; held: number }[];
  pause: null | {
    heldBy: 'rule' | 'reach';
    since: string;
    operatorId: string | null;
    staffReason: string | null;
    rule: { sent: number; bounced: number; complained: number } | null;
  };
  waiting: null | { updates: number; people: number; at: string };
}

/** What the stand-in was asked, and what it will answer. */
export const flowsSaid: {
  items: Held[];
  asked: object[];
  paused: { accountId: string; reason: string }[];
  resumed: { accountId: string; reason: string }[];
  /** Workspaces it knows: any other answers 404, as `flows` does. */
  known: string[];
} = { items: [], asked: [], paused: [], resumed: [], known: [] };

const why = z.object({ reason: z.string() });
const params = z.object({ accountId: zId });
const closed = 'A test stand-in, asked only through `useAction`';

export const flowsSending = defineExtension({
  key: 'flows',
  description:
    'A stand-in for the flows package: what the gate held and who is paused, and Reach’s own Pause and Resume.',
  requires: { buffcore: BUFFCORE_VERSION },
  reads: [],
  hosts: [],
  offers: ['flows.list_sending', 'flows.pause_workspace_sending', 'flows.resume_workspace_sending'],
  routes: [
    handle(
      route({
        method: 'GET',
        path: '/v1/ext/flows/admin/sending',
        query: z.object({ from: z.string(), zone: z.string() }),
        response: z.object({ items: z.array(z.unknown()) }),
        roles: ['owner', 'support'],
        name: 'list_sending',
        description: 'A stand-in for flows: what the gate held, who is paused and what waits.',
        closedBecause: closed,
      }),
      async ({ query }) => {
        flowsSaid.asked.push(query);
        return { items: flowsSaid.items };
      },
    ),
    handle(
      route({
        method: 'POST',
        path: '/v1/ext/flows/admin/workspaces/:accountId/sending/pause',
        params,
        body: why,
        response: z.object({ pausedAt: z.string(), told: z.number() }),
        roles: ['owner'],
        name: 'pause_workspace_sending',
        action: { risk: 'high' },
        description: 'A stand-in for flows that keeps the pause it is asked for.',
        closedBecause: closed,
      }),
      async ({ params: { accountId }, body }) => {
        if (!flowsSaid.known.includes(accountId)) throw notFound();
        flowsSaid.paused.push({ accountId, reason: body.reason });
        return { pausedAt: '2026-11-25T15:00:00.000Z', told: 1 };
      },
    ),
    handle(
      route({
        method: 'POST',
        path: '/v1/ext/flows/admin/workspaces/:accountId/sending/resume',
        params,
        body: why,
        response: z.object({ resumed: z.boolean() }),
        roles: ['owner'],
        name: 'resume_workspace_sending',
        action: { risk: 'low' },
        description: 'A stand-in for flows that keeps the resume it is asked for.',
        closedBecause: closed,
      }),
      async ({ params: { accountId }, body }) => {
        if (!flowsSaid.known.includes(accountId)) throw notFound();
        flowsSaid.resumed.push({ accountId, reason: body.reason });
        return { resumed: true };
      },
    ),
  ],
});
