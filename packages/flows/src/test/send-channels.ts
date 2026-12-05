import { route, zId } from '@buffcore/contracts';
import { uuidv7 } from '@buffcore/db';
import { defaultRules } from '@buffcore/modules/rules';
import { AppError, defineExtension, handle } from '@buffcore/server';
import { z } from 'zod';

export const SEND_LINE = '01928c6e-0000-7000-8000-0000000000c1';

/** What it was asked to send, with the person each went to. */
export const sentMail: { to: string; subject: string; body: string; personId?: string }[] = [];

/** Whether the line is someone's own address, which `channels` refuses a send from unasked (C-113). */
export const sendLine = { personal: false };

/** A stand-in for `channels` that one email her product asks for is sent through: one line, and what it sent. */
export const sendChannels = defineExtension({
  key: 'channels',
  description: 'A stand-in for the sending part, for tests: one email line, and what it was sent.',
  requires: { buffcore: '0.8.34' },
  reads: ['content', 'contact'],
  hosts: [],
  offers: ['channels.list_lines', 'channels.send'],
  contributes: [defaultRules.add({ action: 'channels.send', who: ['machines'], do: 'run' })],
  routes: [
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
              capabilities: z.string(),
              status: z.string(),
              personal: z.boolean(),
            }),
          ),
        }),
        name: 'list_lines',
        flow: true,
        description: 'A test stand-in that lists one active email line.',
        carries: ['contact'],
        closedBecause: 'A test stand-in',
      }),
      async () => ({
        items: [
          {
            id: SEND_LINE,
            kind: 'email',
            capabilities: 'both',
            status: 'active',
            personal: sendLine.personal,
          },
        ],
      }),
    ),
    handle(
      route({
        method: 'POST',
        path: '/v1/ext/channels/send',
        body: z.object({
          lineId: zId,
          to: z.string(),
          subject: z.string(),
          body: z.string(),
          personId: zId.optional(),
        }),
        response: z.object({ message: z.object({ id: zId, status: z.string() }) }),
        name: 'send',
        flow: true,
        action: { risk: 'high' },
        description: 'A test stand-in that keeps what it is asked to send and answers sent.',
        carries: ['content', 'contact'],
        closedBecause: 'A test stand-in',
      }),
      async ({ body }) => {
        if (sendLine.personal) {
          throw new AppError({
            code: 'forbidden',
            status: 403,
            messageKey: 'channels.errors.sendAsNotAllowed',
          });
        }
        sentMail.push(body);
        return { message: { id: uuidv7(), status: 'sent' } };
      },
    ),
  ],
});
