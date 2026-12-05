import { route, zId } from '@buffcore/contracts';
import { uuidv7 } from '@buffcore/db';
import { defaultRules } from '@buffcore/modules/rules';
import { AppError, defineExtension, handle } from '@buffcore/server';
import { z } from 'zod';

const lineId = '01928c6e-0000-7000-8000-0000000000b1';
const outgoing = z.object({
  lineId: zId,
  to: z.email(),
  subject: z.string(),
  body: z.string(),
  // The waitlist's own mail names its delivery; a flow's send (C-136's welcome) does not, as in `channels`.
  deliveryRef: z
    .string()
    .regex(/^flow-run-[0-9a-f-]{36}-[0-9]{1,2}$/)
    .optional(),
});
export const messages = new Map<string, z.infer<typeof outgoing>>();
export const delivery = { ready: true, refused: '' };
export const waitlistChannels = defineExtension({
  key: 'channels',
  description: 'The waitlist sending line and a fixture provider.',
  requires: { buffcore: '0.8.34' },
  reads: ['content', 'contact'],
  hosts: [],
  offers: ['channels.list_lines', 'channels.list_domains', 'channels.send'],
  // As `channels` does (C-135): a flow her product started may send.
  contributes: [defaultRules.add({ action: 'channels.send', who: ['machines'], do: 'run' })],
  routes: [
    handle(
      route({
        method: 'GET',
        path: '/v1/ext/channels/domains',
        query: z.object({ limit: z.coerce.number().optional() }),
        response: z.object({ items: z.array(z.object({ name: z.string(), status: z.string() })) }),
        name: 'list_domains',
        flow: true,
        description: 'List the fixture domain and report whether it is ready to send email.',
        closedBecause: 'A test fixture.',
      }),
      async () => ({
        items: [{ name: 'example.test', status: delivery.ready ? 'ready' : 'pending' }],
      }),
    ),
    handle(
      route({
        method: 'GET',
        path: '/v1/ext/channels/lines',
        query: z.object({ limit: z.coerce.number().optional() }),
        response: z.object({
          items: z.array(
            z.object({
              id: zId,
              kind: z.string(),
              status: z.string(),
              address: z.email(),
              capabilities: z.string(),
            }),
          ),
        }),
        name: 'list_lines',
        flow: true,
        description: 'List the fixture sending line with its address, capabilities and status.',
        closedBecause: 'A test fixture.',
      }),
      async () => ({
        items: [
          {
            id: lineId,
            kind: 'email',
            status: 'active',
            address: 'hello@example.test',
            capabilities: 'both',
          },
        ],
      }),
    ),
    handle(
      route({
        method: 'POST',
        path: '/v1/ext/channels/send',
        body: outgoing,
        response: z.object({ message: z.object({ id: zId, status: z.string() }) }),
        name: 'send',
        flow: true,
        action: { risk: 'high' },
        carries: ['contact', 'content'],
        description: 'Record the fixture email in memory and return the message identifier.',
        closedBecause: 'A test fixture.',
      }),
      async ({ body }) => {
        if (body.to === delivery.refused) throw new AppError('conflict');
        const id = uuidv7();
        messages.set(body.deliveryRef ?? id, body);
        return { message: { id, status: 'sent' } };
      },
    ),
  ],
});
