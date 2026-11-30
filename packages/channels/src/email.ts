import { uuidv7 } from '@buffcore/db';
import { z } from 'zod';
import type { Adapter, Received } from './adapter.ts';
import { MARKUP_PERCENT } from './markup.ts';
import { REPORTED, type Reported } from './vocabulary.ts';

/** $0.10 per 1,000 emails plus the markup (20%, Q19), in cents: 0.012. */
export const EMAIL_COST_CENTS = (10 * (100 + MARKUP_PERCENT)) / 100 / 1000;

/** What an email brings beside who it is for and from: its words, HTML, attachments, checks and reply headers. */
export const mailFields = {
  subject: z.string().default(''),
  body: z.string(),
  /** The mail as HTML, when it came with some (C-112): cleaned before it is kept. */
  html: z.string().optional(),
  /** Its attachments: names and sizes; their content stays with the provider. */
  files: z
    .array(
      z.object({
        name: z.string().max(500),
        type: z.string().max(200).optional(),
        bytes: z.number().int().min(0),
      }),
    )
    .max(200)
    .optional(),
  /** What the provider checked (C-098): spam, a virus, whether the sender's domain could be confirmed. */
  checks: z
    .object({
      spam: z.boolean().optional(),
      virus: z.boolean().optional(),
      sender: z.enum(['confirmed', 'unconfirmed']).optional(),
    })
    .optional(),
  /** The reply headers (C-023): the Message-ID this answers, and the conversation's before it. */
  inReplyTo: z.string().optional(),
  references: z.array(z.string()).max(50).optional(),
};
const arrival = z.object({
  type: z.literal('message'),
  to: z.string().min(1),
  from: z.string().min(1),
  ...mailFields,
});
const report = z.object({
  type: z.literal('status'),
  providerId: z.string().min(1),
  status: z.enum([...REPORTED, 'opened']),
});

const resendOpen = z.object({
  type: z.literal('email.opened'),
  data: z.object({ email_id: z.string().min(1) }),
});
const sesOpen = z.object({
  eventType: z.literal('Open'),
  mail: z.object({ messageId: z.string().min(1) }),
});

function providerOpen(payload: unknown): Received | null {
  const resend = resendOpen.safeParse(payload);
  if (resend.success)
    return { type: 'status', providerId: resend.data.data.email_id, status: 'opened' };
  const ses = sesOpen.safeParse(payload);
  return ses.success
    ? { type: 'status', providerId: ses.data.mail.messageId, status: 'opened' }
    : null;
}

/** What the simulator says about an address: `bounce@…` bounces, `complaint@…` complains. */
export function simulated(address: string): Reported {
  const name = address.split('@')[0]?.toLowerCase();
  if (name === 'bounce') return 'bounced';
  if (name === 'complaint') return 'complained';
  return 'delivered';
}

/**
 * The email adapter with no provider behind it, for tests that play what a provider reports
 * (a bounce, a complaint): nothing leaves the process. It answers a send at once, the way the
 * provider's report would arrive later. The app itself runs on `emailService`.
 */
export const emailSimulator: Adapter = {
  kind: 'email',
  capabilities: ['texts', 'receive_only'],
  consent: 'email',
  normalize(address) {
    const trimmed = address.trim().toLowerCase();
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed) ? trimmed : null;
  },
  cost: () => EMAIL_COST_CENTS,
  send: async (_ctx, _line, message) => ({
    providerId: `sim_${uuidv7()}`,
    status: simulated(message.to),
  }),
  receive(payload): Received | null {
    const found = z.union([arrival, report]).safeParse(payload);
    return found.success ? found.data : providerOpen(payload);
  },
};
