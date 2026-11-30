import { DEGRADED_AT } from '@buffcore/contracts/ops';

/**
 * Email in's state, the one rule (C-131). Status's own words, and `off` for a service that isn't set
 * up. Pure and free of server code, so the check (`email-in-status.ts`) and the console's scenes
 * ask the same function.
 */
export type MailState = 'healthy' | 'degraded' | 'down' | 'unknown' | 'off';

/**
 * Refused mails, with none received, it takes to call Email in Down, which emails and pushes the
 * Owners past quiet hours. BuffCore calls a channel Down when everything in the window failed,
 * even one message; for mail coming in, one odd mail in a quiet quarter hour is not an outage.
 * Fewer than this, and nothing received, is Degraded: worth a look, never a page.
 */
export const REFUSED_FOR_DOWN = 3;

/** What the inbound hook heard in the last 15 minutes: every mail, and how many of them it refused. */
export interface Heard {
  total: number;
  failed: number;
}

/**
 * BuffCore's rule for a channel (nothing heard is Unknown, 20% failed is Degraded), with the one
 * floor above for Down. Mail that stops arriving is Unknown, like a quiet night: it never pages,
 * and the line shows when the hook last heard. Nothing set up is Off.
 */
export function inboundLine(provider: string | undefined, heard: Heard | undefined): MailState {
  if (!provider) return 'off';
  if (!heard || heard.total === 0) return 'unknown';
  if (heard.failed === heard.total && heard.failed >= REFUSED_FOR_DOWN) return 'down';
  return heard.failed / heard.total >= DEGRADED_AT ? 'degraded' : 'healthy';
}
