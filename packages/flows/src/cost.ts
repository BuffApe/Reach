import { createHash } from 'node:crypto';
import { formatMoney } from '@buffcore/i18n';
import { type Ctx, notFound, type useAction } from '@buffcore/server';
import { GateDecisionEntity } from './entity.ts';
import { act } from './flow-system.ts';
import { MARKUP_PERCENT } from './markup.ts';
import type { Step } from './steps.ts';
import type { Channel, Reason } from './vocabulary.ts';

/**
 * The owner's one price (C-062, C-122): every email costs what it costs us plus the markup (20%, Q19),
 * $0.10 per 1,000 and 20%, which is 0.012 of a cent. Amounts here are in thousandths of a cent so that
 * nothing is a fraction: an email is 12. A channel with no price yet (texts, until their change) is
 * held, never sent free.
 */
const PROVIDER_EMAIL = 10;
export const PRICE: Record<Channel, number | null> = {
  email: (PROVIDER_EMAIL * (100 + MARKUP_PERCENT)) / 100,
  text: null,
};
const PER_CENT = 1000;

/**
 * The most a send can take from the balance, in whole cents: its emails' share of a cent, rounded up.
 * Whatever the running total already holds, what is taken is never more than this.
 */
export const atMostCents = (emails: number, price: number) =>
  Math.ceil((emails * price) / PER_CENT);

/**
 * What leaves the balance for `emails` more emails when `before` have already been added to the
 * account's running total: a cent each time the total reaches one.
 */
export const centsTaken = (before: number, emails: number, price: number) =>
  Math.floor(((before + emails) * price) / PER_CENT) - Math.floor((before * price) / PER_CENT);

/** The rows that say a message went to a person: with it in the running total, or without. */
export const SENT = ['costTaken', 'costSent'] as const;

/** What the gate says about the cost of one message, for the screen that shows it. */
export interface Cost {
  /** Whether the balance counts this send; false when `reach` is not there or the channel is free. */
  metered: boolean;
  emails: number;
  /** The most it can take, in cents. Never less than what is taken. */
  atMostCents: number;
  balanceCents: number | null;
  /** Whether that much is held from the balance while the message waits. */
  held: boolean;
  /** How many cents the balance is short of the most it can take; zero when it is not. */
  shortCents: number;
}

interface Balance {
  balanceCents: number;
  freeLeft: number | null;
}
type Reserved =
  | { status: 'reserved'; reservationId: string; heldCents: number; balanceCents: number }
  | { status: 'short'; balanceCents: number; neededCents: number };
type Settled = { drawnCents: number; balanceCents: number };
type Answer<T> = { missing: true } | { waiting: true } | { done: T };

/**
 * Ask `reach` by key, and say whether it is not there, would not answer yet, or answered. A stop in a
 * run her product started (C-135) waits: a send is never unmetered because the seam said no.
 */
async function askReach<T>(
  ctx: Ctx,
  key: string,
  input: Parameters<typeof useAction>[2],
): Promise<Answer<T>> {
  const used = await act(ctx, key, input);
  if ('missing' in used) return { missing: true };
  return 'done' in used ? { done: used.done as T } : { waiting: true };
}

/** The key a message's hold goes by, so asking again for the same message answers the same hold. */
const holdReference = (ref: string) =>
  `flows:${createHash('sha256').update(ref).digest('hex').slice(0, 32)}`;

/**
 * What a message of `emails` costs, said before it is spent, and the money held for it when it
 * waits (`hold`). Short of the balance the whole message is held, never part-sent, and at $0.00 every
 * message waits, a receipt and a sign-in code too. Without `reach` it is not metered.
 */
export async function costOf(
  ctx: Ctx,
  message: { ref: string; channel: Channel },
  emails: number,
  how: { hold: boolean; toSelf: boolean },
): Promise<{ step: Step; cost: Cost }> {
  const { channel } = message;
  const price = PRICE[channel];
  const atMost = price === null ? 0 : atMostCents(emails, price);
  const money = (cents: number) => formatMoney(ctx.locale, cents, 'USD');
  const base: Cost = {
    metered: false,
    emails,
    atMostCents: atMost,
    balanceCents: null,
    held: false,
    shortCents: 0,
  };
  const said = (
    result: Step['result'],
    reason: Reason,
    cost: Partial<Cost> = {},
    detail: Record<string, string> = {},
  ) => ({
    step: { check: 'cost' as const, result, reason, detail: { channel, ...detail } },
    cost: { ...base, ...cost },
  });
  const asked = await askReach<Balance>(ctx, 'reach.get_balance', {});
  if ('missing' in asked) return said('send', 'costNotMetered');
  if (!('done' in asked)) return said('hold', 'costUnchecked');
  if (price === null) return said('hold', 'costNoPrice');
  const { balanceCents, freeLeft } = asked.done;
  const metered = { metered: true, balanceCents };
  const detail = { cost: money(atMost), balance: money(balanceCents), emails: String(emails) };
  const short = (neededCents: number) =>
    said(
      'hold',
      balanceCents <= 0 ? 'costZero' : 'costShort',
      { ...metered, shortCents: neededCents },
      { ...detail, needed: money(neededCents) },
    );
  if (!how.hold) {
    const free = how.toSelf && (freeLeft ?? 0) > 0;
    if (free) return said('send', 'costFree', metered, detail);
    return balanceCents >= atMost
      ? said('send', 'costWithin', metered, detail)
      : short(atMost - balanceCents);
  }
  const held = await askReach<Reserved>(ctx, 'reach.reserve_balance', {
    body: {
      cents: atMost,
      what: 'update',
      toSelf: how.toSelf,
      reference: holdReference(message.ref),
    },
  });
  if (!('done' in held)) return said('hold', 'costUnchecked', metered);
  if (held.done.status === 'short') return short(held.done.neededCents);
  const { reservationId, heldCents } = held.done;
  return said(
    'send',
    heldCents > 0 ? 'costHeld' : 'costFree',
    { ...metered, balanceCents: held.done.balanceCents, held: heldCents > 0 },
    { ...detail, reservation: reservationId },
  );
}

/** What a settled send answers: whether the money was taken, how much, and what is left. */
export interface Settlement {
  /** False when the send was not metered, or `reach` would not settle yet. */
  settled: boolean;
  emails: number;
  takenCents: number;
  balanceCents: number | null;
}

/**
 * One row for each person a message went to, kept so the gate can say what a person got lately
 * (fatigue, C-063): `costTaken` when the email joined the running total, with the cents taken on the
 * first; `costSent` when it adds nothing to it (a free send, or no balance to take from).
 */
function keepSent(
  ctx: Ctx,
  accountId: string,
  ref: string,
  people: readonly string[],
  channel: string,
  reason: 'costTaken' | 'costSent',
  drawnCents = 0,
) {
  for (const [index, person] of people.entries()) {
    ctx.em.create(GateDecisionEntity, {
      accountId,
      messageRef: ref,
      contactId: person,
      checkName: 'cost',
      result: 'send',
      reason,
      detail:
        reason === 'costTaken'
          ? { channel, taken: index === 0 ? String(drawnCents) : '0' }
          : { channel },
      at: new Date(),
    });
  }
}

/**
 * A message has gone to `people`. A held one takes what it cost from the hold and gives the rest back
 * (nobody sent gives it all back): the emails join the account's one running total, and a cent leaves
 * the balance each time the total reaches one. A send to her own address that was free adds nothing.
 * However it was paid for, each person it went to is kept (once for each message), because that is
 * what fatigue counts.
 */
export async function settleSend(
  ctx: Ctx,
  accountId: string,
  ref: string,
  people: readonly string[],
): Promise<Settlement> {
  const kept = await ctx.em.findOne(
    GateDecisionEntity,
    {
      accountId,
      messageRef: ref,
      checkName: 'cost',
      reason: { $in: ['costHeld', 'costFree', 'costNotMetered'] },
    },
    { orderBy: { at: 'desc' } },
  );
  if (!kept) throw notFound();
  const none = { settled: false, emails: 0, takenCents: 0, balanceCents: null };
  const channel = kept.detail.channel ?? '';
  const where = { accountId, checkName: 'cost' as const, reason: 'costTaken' as const };
  const already =
    (await ctx.em.count(GateDecisionEntity, {
      ...where,
      reason: { $in: [...SENT] },
      messageRef: ref,
    })) > 0;
  const reservation = kept.detail.reservation;
  if (kept.reason === 'costNotMetered' || !reservation) {
    if (!already) keepSent(ctx, accountId, ref, people, channel, 'costSent');
    await ctx.em.flush();
    return { ...none, settled: true };
  }
  const price = PRICE[channel as Channel] ?? 0;
  const before = await ctx.em.count(GateDecisionEntity, where);
  const emails = kept.reason === 'costHeld' && !already ? people.length : 0;
  const settled = await askReach<Settled>(ctx, 'reach.settle_balance', {
    body: { reservationId: reservation, cents: centsTaken(before, emails, price) },
  });
  if (!('done' in settled)) return none;
  if (emails) keepSent(ctx, accountId, ref, people, channel, 'costTaken', settled.done.drawnCents);
  else if (!already) keepSent(ctx, accountId, ref, people, channel, 'costSent');
  await ctx.em.flush();
  return {
    settled: true,
    emails,
    takenCents: settled.done.drawnCents,
    balanceCents: settled.done.balanceCents,
  };
}
