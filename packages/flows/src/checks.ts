import type { Ctx } from '@buffcore/server';
import { SENT } from './cost.ts';
import { GateDecisionEntity, PostalAddressEntity } from './entity.ts';
import { spamSignals } from './spam.ts';
import { type Checked, type Step, step } from './steps.ts';
import { type Kind, WEEK_MS } from './vocabulary.ts';

/**
 * Fatigue, spam signals and the postal address (C-063) are about marketing email: a receipt or a
 * sign-in code is not held back for them, and a text has its own rules. They leave no row for anything else.
 */
export const marketingEmail = (message: Checked, kind: Kind) =>
  kind === 'marketing' && message.channel === 'email';

/**
 * How many emails this person got from the business in the 7 days before `at`, from the gate's own
 * record: every send goes through the gate, and `flows.gate_settle` keeps one row for each person a
 * message went to. The message being checked is not counted against itself.
 */
export async function recentEmails(
  ctx: Ctx,
  accountId: string,
  person: string,
  at: Date,
  ref: string,
): Promise<number> {
  const rows = await ctx.em.find(GateDecisionEntity, {
    accountId,
    contactId: person,
    checkName: 'cost',
    reason: { $in: [...SENT] },
    at: { $gt: new Date(at.getTime() - WEEK_MS) },
    messageRef: { $ne: ref },
  });
  return rows.filter((row) => row.detail.channel === 'email').length;
}

/**
 * How many of these people are already at the limit, counted the way `recentEmails` counts each one but in one
 * question for all of them: what a look at a message says before it goes (C-014), where asking the gate person by
 * person would keep a row for each check and ask `contacts` twice for each.
 */
export async function atLimitAmong(
  ctx: Ctx,
  accountId: string,
  people: readonly string[],
  limit: number,
  at: Date,
  ref: string,
): Promise<number> {
  if (people.length === 0) return 0;
  const rows = await ctx.em.find(GateDecisionEntity, {
    accountId,
    contactId: { $in: [...people] },
    checkName: 'cost',
    reason: { $in: [...SENT] },
    at: { $gt: new Date(at.getTime() - WEEK_MS) },
    messageRef: { $ne: ref },
  });
  const counts = new Map<string, number>();
  for (const row of rows) {
    if (row.detail.channel === 'email') {
      counts.set(row.contactId, (counts.get(row.contactId) ?? 0) + 1);
    }
  }
  return [...counts.values()].filter((count) => count >= limit).length;
}

/**
 * Fatigue: a person who already got the most emails a week is skipped this time, and gets the next one.
 */
export async function fatigueStep(
  ctx: Ctx,
  accountId: string,
  person: string,
  limit: number,
  at: Date,
  ref: string,
): Promise<Step> {
  const count = await recentEmails(ctx, accountId, person, at, ref);
  const detail = { count: String(count), limit: String(limit) };
  return count >= limit
    ? step('fatigue', 'skip', 'fatigueAtLimit', detail)
    : step('fatigue', 'send', 'fatigueClear', detail);
}

/**
 * Spam signals in the subject and the words: all caps, `!!`, a phrase like "free money", a link
 * shortener. The email waits for its sender to fix them. (A missing unsubscribe link is the content check's.)
 */
export function spamStep(message: Checked): Step {
  const found = spamSignals(message.subject ?? '', message.body);
  if (!found.subject && !found.words && !found.links) return step('spam', 'send', 'spamClear');
  const said = (on: boolean) => (on ? 'yes' : 'no');
  return step('spam', 'hold', 'spamFound', {
    subject: said(found.subject),
    words: said(found.words),
    links: said(found.links),
  });
}

/** The business's postal address as the owner saved it, or none. */
export async function savedAddress(ctx: Ctx, accountId: string): Promise<string | null> {
  const row = await ctx.em.findOne(PostalAddressEntity, { accountId });
  return row?.address ?? null;
}

/** A marketing email carries the business's postal address: until it is saved the email waits. */
export const postalStep = (address: string | null): Step =>
  address === null
    ? step('postal', 'hold', 'postalMissing')
    : step('postal', 'send', 'postalSaved');
