import { route } from '@buffcore/contracts';
import { z } from 'zod';
import { mailFields } from './email.ts';

/**
 * Real mail that reached BuffCore's inbound door (C-098): the inbound-mail extension reads it once and
 * asks `channels` to place it, by key, with the addresses the provider says it was delivered to.
 */
export const takeMail = route({
  method: 'POST',
  path: '/v1/ext/channels/mail',
  body: z.object({
    /** The addresses the provider delivered it to (the envelope, not the `To` header). */
    envelopeTo: z.array(z.string().min(1).max(320)).min(1).max(100),
    from: z.string().min(1).max(320),
    ...mailFields,
  }),
  response: z.object({
    /** How many of the envelope's addresses were a line of a workspace and took the mail. */
    lines: z.number().int().min(0),
    /** How many addresses nobody made were returned to the sender (C-101); left out when none. */
    bounced: z.number().int().min(1).optional(),
  }),
  name: 'take_mail',
  intake: true,
  // `machine` is an added kind, closed by default: the extension's caller is one, so the route names it.
  actors: ['machine'],
  action: { risk: 'low' },
  description:
    "Place an email that arrived from outside on the workspace lines it was delivered to, found by the envelope's addresses, and hand it on as an email on each (a conversation, or a stop honoured). Input: the envelope's addresses, who wrote it, its words, HTML, attachments, the provider's checks and its reply headers. Answers how many lines took it. Only the inbound-mail extension calls it, by key.",
  carries: ['content', 'contact'],
  closedBecause:
    'Mail from outside reaches it through the inbound-mail extension, by key; machines and the AI never post mail',
});
