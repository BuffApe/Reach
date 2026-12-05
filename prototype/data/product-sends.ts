/**
 * Send one email from your product (C-137): what her product asked Reach to send this week, one
 * call each (`flows_send_request`): a password reset each time someone asked her app for one, Tomas
 * the last, and the same reset held while her balance was empty. No flow sends a reset: only her
 * product knows when someone asked. Made up: people from her list, example domains only.
 */
import type { PropValue } from '../../apps/app/src/screens/events-example.ts';
import { byName, paying } from './roster.ts';
import type { SendRec } from './sends.ts';

/** Where her product posts one email: the send route on a made-up Reach. */
export const SEND_ADDRESS = 'https://api.reach.example/v1/ext/flows/send';

/** One email her product asked for: the template, the person, the data, and where it stands. */
export interface SendRequest {
  id: string;
  /** The template's id. */
  template: string;
  to: { email: string; name: string };
  data: Readonly<Record<string, PropValue>>;
  /** Her product's own key for the ask, so a retry sends nothing twice. */
  idempotencyKey: string;
  at: string;
  /** Queued at once, sent within seconds, or held. */
  status: 'queued' | 'sent' | 'held';
  /** Why it is held: her balance is empty, or a spam signal. */
  held?: 'balance' | 'spam';
}

const HOUR = 3_600_000;
const MONDAY = Date.parse('2026-11-16T14:05:00Z');

/** A reset link as her app makes it, one made-up token for each ask. */
export const resetLink = (token: string) => `https://lumennotes.example/reset/${token}`;
const token = (i: number) => (0x2f6a1 + i * 7919).toString(36);

/** One ask for a reset, as her product sends it: the link is the only data Reach can't fill. */
const reset = (
  n: number,
  to: { email: string; name: string },
  tok: string,
  at: string,
): SendRequest => ({
  id: `01928c6e-7000-7000-8000-0000000005${String(n).padStart(2, '0')}`,
  template: 'reset',
  to,
  data: { reset_link: resetLink(tok) },
  idempotencyKey: `reset-${tok}`,
  at,
  status: 'sent',
});

/** The resets before Tomas's: one every few hours since Monday, to people with an account. */
const earlier: SendRequest[] = paying()
  .slice(0, 11)
  .map((p, i) =>
    reset(
      i + 1,
      { email: p.email, name: p.name },
      token(i),
      new Date(MONDAY + i * 3.5 * HOUR).toISOString(),
    ),
  );

/** Tomas asked her app for a reset at 4:19 AM, and her product sent it with one call. */
export const tomasReset: SendRequest = reset(
  12,
  { email: byName('Tomas Rivera')?.email ?? 'tomas.rivera@example.com', name: 'Tomas Rivera' },
  't9rw4q',
  '2026-11-18T09:19:00Z',
);

/** The same reset while her balance was empty: held, and it says why. */
export const tomasHeld: SendRequest = { ...tomasReset, status: 'held', held: 'balance' };

/** What her product sent this week, oldest first. */
export const productSends: SendRequest[] = [...earlier, tomasReset];

/** This week's resets from her product as one send of the model, as a flow's are (`sends.ts`). */
export const productWeek: SendRec = {
  id: 'product-reset',
  kind: 'template',
  from: 'product',
  template: 'reset',
  name: 'Password reset',
  topic: null,
  to: productSends.map((r) => byName(r.to.name)?.id ?? r.to.name),
  skipped: [],
  at: tomasReset.at,
  went: true,
};

/** The asks behind a send her product made, one per person it reached. */
export const requestsOf = (s: SendRec): SendRequest[] =>
  s.from === 'product' ? productSends.filter((r) => r.template === s.template) : [];
