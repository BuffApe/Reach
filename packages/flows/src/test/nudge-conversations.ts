import { route, zId } from '@buffcore/contracts';
import { defaultRules } from '@buffcore/modules/rules';
import { defineExtension, handle } from '@buffcore/server';
import { z } from 'zod';

export const told: { personId: string; memberId: string }[] = [];
export const answered = new Set<string>();

export const nudgeConversations = defineExtension({
  key: 'conversations',
  description: 'A fixture inbox that keeps replies and alerts for the nudge playbooks.',
  requires: { buffcore: '0.8.34' },
  reads: ['content', 'contact'],
  hosts: [],
  offers: ['conversations.playbook_replies', 'conversations.alert'],
  // As `conversations` does (C-135): a flow her product started may tell the team.
  contributes: [defaultRules.add({ action: 'conversations.alert', who: ['machines'], do: 'run' })],
  routes: [
    handle(
      route({
        method: 'GET',
        path: '/v1/ext/conversations/playbook-replies',
        name: 'playbook_replies',
        flow: true,
        description: 'Return the fixture replies for the requested outbound email identifiers.',
        closedBecause: 'This inbox exists only in hermetic tests.',
        query: z.object({ ids: z.string() }),
        response: z.object({
          replies: z.array(
            z.object({ answeredId: zId, threadId: zId.nullable(), at: z.iso.datetime() }),
          ),
        }),
      }),
      async ({ query }) => ({
        replies: query.ids
          .split(',')
          .filter((id) => answered.has(id))
          .map((answeredId) => ({
            answeredId,
            threadId: null,
            at: new Date().toISOString(),
          })),
      }),
    ),
    handle(
      route({
        method: 'POST',
        path: '/v1/ext/conversations/alert',
        name: 'alert',
        flow: true,
        description: 'Keep a fixture alert with its contact and intended workspace member.',
        closedBecause: 'This inbox exists only in hermetic tests.',
        action: { risk: 'low' },
        carries: ['content', 'contact'],
        body: z.object({ text: z.string(), ref: z.string(), personId: zId, memberId: zId }),
        response: z.object({ ok: z.literal(true), told: z.number() }),
      }),
      async ({ body }) => {
        told.push({ personId: body.personId, memberId: body.memberId });
        return { ok: true as const, told: 1 };
      },
    ),
  ],
});
