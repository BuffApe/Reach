import { uuidv7 } from '@buffcore/db';
import { type Ctx, flushOrConflict, notFound } from '@buffcore/server';
import {
  type EntryKind,
  FREE_OWN_SENDS,
  STARTER_CREDIT_CENTS,
  type What,
} from './balance-words.ts';
import { BalanceEntryEntity, SiteProfileEntity } from './entity.ts';
import { recordCost } from './measure-cost.ts';

/** What the screens list: a credit adds, a draw spends, `free` costs nothing. Holds are not listed. */
const LISTED: readonly EntryKind[] = ['credit', 'draw', 'reversal', 'free', 'refund'];

/** An entry as the contract shows it: always positive, the kind says which way it went. */
export const toEntry = (row: {
  id: string;
  kind: EntryKind;
  what: What;
  amountCents: number;
  createdAt: Date;
}) => ({
  id: row.id,
  kind:
    row.kind === 'draw'
      ? ('draw' as const)
      : row.kind === 'free'
        ? ('free' as const)
        : row.kind === 'refund'
          ? ('refund' as const)
          : ('credit' as const),
  what: row.what,
  cents: Math.abs(row.amountCents),
  at: row.createdAt.toISOString(),
});

interface Staged {
  kind: EntryKind;
  what: What;
  /** What it moves, signed. */
  amountCents: number;
  reference: string;
}

/** Stage an entry for the next flush. */
const stage = (ctx: Ctx, accountId: string, entry: Staged) =>
  ctx.em.create(BalanceEntryEntity, { accountId, ...entry });

export const find = (ctx: Ctx, accountId: string, kind: EntryKind, reference: string) =>
  ctx.em.findOne(BalanceEntryEntity, { accountId, kind, reference });

/** Write an entry once: asking again for the same kind and reference answers the first. */
export async function put(ctx: Ctx, accountId: string, entry: Staged) {
  const found = await find(ctx, accountId, entry.kind, entry.reference);
  if (found) return found;
  const row = stage(ctx, accountId, entry);
  await flushOrConflict(ctx.em);
  if (entry.kind === 'draw' || entry.kind === 'reversal') await recordCost(ctx, accountId, row);
  return row;
}

/** What is left to spend: what every entry moved, added up. Holds are already taken out of it. */
export async function balanceOf(ctx: Ctx, accountId: string): Promise<number> {
  const [row] = await ctx.em.execute<{ total: number }[]>(
    'select coalesce(sum(amount_cents), 0)::int as total from reach_balance_entry where account_id = ?',
    [accountId],
  );
  return row?.total ?? 0;
}

/**
 * A workspace's ledger begins with its starter credit (Q1), the first time anything looks at it. One
 * that read its website before the ledger existed has that read drawn from it now, so the balance it
 * had is the balance it keeps.
 */
export async function ensureLedger(ctx: Ctx, accountId: string): Promise<void> {
  if ((await ctx.em.count(BalanceEntryEntity, { accountId })) > 0) return;
  stage(ctx, accountId, {
    kind: 'credit',
    what: 'starter',
    amountCents: STARTER_CREDIT_CENTS,
    reference: 'starter',
  });
  const profile = await ctx.em.findOne(SiteProfileEntity, { accountId });
  const read =
    profile && profile.readCostCents > 0
      ? stage(ctx, accountId, {
          kind: 'draw',
          what: 'site',
          amountCents: -profile.readCostCents,
          reference: `site:${uuidv7()}`,
        })
      : null;
  await flushOrConflict(ctx.em);
  if (read) await recordCost(ctx, accountId, read);
}

/** Add money that was paid for: once per payment, whatever number of times it is confirmed. */
export async function credit(
  ctx: Ctx,
  accountId: string,
  what: What,
  cents: number,
  reference: string,
): Promise<void> {
  await ensureLedger(ctx, accountId);
  await put(ctx, accountId, { kind: 'credit', what, amountCents: cents, reference });
}

/**
 * Run what reads the balance and then writes against it one workspace at a time: a second caller for
 * the same workspace waits until the first has committed, so two holds that each fit the balance but
 * not both can't both pass the check. The lock lets go with the transaction. Another workspace is
 * never kept waiting.
 */
export function alone<T>(ctx: Ctx, accountId: string, work: (own: Ctx) => Promise<T>): Promise<T> {
  return ctx.em.transactional(async (em) => {
    await em.execute('select pg_advisory_xact_lock(hashtext(?))', [`reach.balance:${accountId}`]);
    return work({ ...ctx, em });
  });
}

/**
 * Spend what something cost, never more than is there: the balance does not go below zero. Answers
 * what was actually drawn.
 */
export const spend = (
  ctx: Ctx,
  accountId: string,
  what: What,
  cents: number,
  reference: string,
): Promise<number> =>
  alone(ctx, accountId, (own) => spendWhatIsThere(own, accountId, what, cents, reference));

export async function spendWhatIsThere(
  ctx: Ctx,
  accountId: string,
  what: What,
  cents: number,
  reference: string,
): Promise<number> {
  await ensureLedger(ctx, accountId);
  const drawn = Math.min(cents, await balanceOf(ctx, accountId));
  if (drawn > 0) await put(ctx, accountId, { kind: 'draw', what, amountCents: -drawn, reference });
  return drawn;
}

/** Record something that cost nothing and say so (the first email to herself, Q1). */
export async function recordFree(
  ctx: Ctx,
  accountId: string,
  what: What,
  reference: string,
): Promise<void> {
  await ensureLedger(ctx, accountId);
  await put(ctx, accountId, { kind: 'free', what, amountCents: 0, reference });
}

/** How many sends to her own address are still free, or null before her first email went (Q1). */
export async function freeLeft(ctx: Ctx, accountId: string): Promise<number | null> {
  if (!(await ctx.em.count(BalanceEntryEntity, { accountId, kind: 'free', what: 'firstEmail' })))
    return null;
  const used = await ctx.em.count(BalanceEntryEntity, { accountId, kind: 'free', what: 'ownSend' });
  return Math.max(0, FREE_OWN_SENDS - used);
}

/** The latest entries a person reads, newest first. */
export const recentEntries = (ctx: Ctx, accountId: string, limit = 20) =>
  ctx.em.find(
    BalanceEntryEntity,
    { accountId, kind: { $in: [...LISTED] } },
    { orderBy: { createdAt: 'desc', id: 'desc' }, limit },
  );

/** What a reservation answers: held, or short of what it needs. */
export type Reserved =
  | { status: 'reserved'; reservationId: string; heldCents: number; balanceCents: number }
  | { status: 'short'; balanceCents: number; neededCents: number };

/**
 * Hold what something will cost before it goes. Short of it, nothing is held and the answer says by
 * how much (a send is held whole, never part-sent). A send to her own address is free while the
 * first ones last (Q1). The same `reference` answers the same hold.
 */
export const reserve = (ctx: Ctx, accountId: string, input: ReserveInput): Promise<Reserved> =>
  alone(ctx, accountId, (own) => holdWhatIsThere(own, accountId, input));

type ReserveInput = { cents: number; what: What; toSelf: boolean; reference: string };

async function holdWhatIsThere(
  ctx: Ctx,
  accountId: string,
  input: ReserveInput,
): Promise<Reserved> {
  await ensureLedger(ctx, accountId);
  const kept =
    (await find(ctx, accountId, 'hold', input.reference)) ??
    (await find(ctx, accountId, 'free', input.reference));
  if (kept) {
    return {
      status: 'reserved',
      reservationId: kept.id,
      heldCents: -kept.amountCents,
      balanceCents: await balanceOf(ctx, accountId),
    };
  }
  const balanceCents = await balanceOf(ctx, accountId);
  const free = input.toSelf && ((await freeLeft(ctx, accountId)) ?? 0) > 0;
  if (!free && input.cents > balanceCents) {
    return { status: 'short', balanceCents, neededCents: input.cents - balanceCents };
  }
  const held = await put(
    ctx,
    accountId,
    free
      ? { kind: 'free', what: 'ownSend', amountCents: 0, reference: input.reference }
      : { kind: 'hold', what: input.what, amountCents: -input.cents, reference: input.reference },
  );
  return {
    status: 'reserved',
    reservationId: held.id,
    heldCents: -held.amountCents,
    balanceCents: await balanceOf(ctx, accountId),
  };
}

/**
 * Settle a hold with what it really cost: the hold is given back and the cost drawn, in one write,
 * never more than was held. Settling again answers the first settlement. A free reservation costs
 * nothing. Answers what was drawn and what is left.
 */
export async function settle(
  ctx: Ctx,
  accountId: string,
  reservationId: string,
  cents: number,
): Promise<{ drawnCents: number; balanceCents: number }> {
  const hold = await ctx.em.findOne(BalanceEntryEntity, {
    id: reservationId,
    accountId,
    kind: { $in: ['hold', 'free'] },
  });
  if (!hold) throw notFound();
  if (hold.kind === 'hold') {
    const released = await find(ctx, accountId, 'release', hold.id);
    if (!released) {
      const held = -hold.amountCents;
      const drawnNow = Math.min(cents, held);
      stage(ctx, accountId, {
        kind: 'release',
        what: hold.what,
        amountCents: held,
        reference: hold.id,
      });
      const draw =
        drawnNow > 0
          ? stage(ctx, accountId, {
              kind: 'draw',
              what: hold.what,
              amountCents: -drawnNow,
              reference: hold.id,
            })
          : null;
      await flushOrConflict(ctx.em);
      if (draw) await recordCost(ctx, accountId, draw);
    }
  }
  const drawn = await find(ctx, accountId, 'draw', hold.id);
  return {
    drawnCents: drawn ? -drawn.amountCents : 0,
    balanceCents: await balanceOf(ctx, accountId),
  };
}

/** Take a draw back (a send that bounced and is not charged): once per draw. Answers what is left. */
export async function reverse(ctx: Ctx, accountId: string, drawId: string): Promise<number> {
  const draw = await ctx.em.findOne(BalanceEntryEntity, { id: drawId, accountId, kind: 'draw' });
  if (!draw) throw notFound();
  await put(ctx, accountId, {
    kind: 'reversal',
    what: draw.what,
    amountCents: -draw.amountCents,
    reference: draw.id,
  });
  return balanceOf(ctx, accountId);
}
