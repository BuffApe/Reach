import { uuidv7 } from '@buffcore/db';
import { type Ctx, callerAccountId, forbidden, handle } from '@buffcore/server';
import { carryAiCost as carry } from './ai-cost.ts';
import {
  carryAiCost,
  checkTopup,
  createTopup,
  getBalance,
  reserveBalance,
  reverseBalance,
  settleBalance,
} from './balance-contract.ts';
import { levelOf } from './balance-words.ts';
import {
  balanceOf,
  ensureLedger,
  freeLeft,
  recentEntries,
  reserve,
  reverse,
  settle,
  toEntry,
} from './ledger.ts';
import { may } from './rights.ts';
import { confirmTopup, startTopup } from './topup.ts';

const account = (ctx: Ctx) => {
  const accountId = callerAccountId(ctx);
  if (!accountId) throw forbidden();
  return accountId;
};

/** The prepaid balance's routes (C-012): what is left, adding money, and holding, settling and reversing it by key. */
export const balanceRoutes = [
  handle(getBalance, async (_req, ctx) => {
    const accountId = account(ctx);
    await ensureLedger(ctx, accountId);
    const balanceCents = await balanceOf(ctx, accountId);
    return {
      balanceCents,
      level: levelOf(balanceCents),
      freeLeft: await freeLeft(ctx, accountId),
      entries: (await recentEntries(ctx, accountId)).map(toEntry).map((entry) => ({
        ...entry,
        kind: entry.kind === 'refund' ? ('draw' as const) : entry.kind,
      })),
    };
  }),

  // Adding money is the Owner's (C-125); holding, settling and reversing what a send costs is a Teammate's too.
  handle(createTopup, async ({ body }, ctx) => {
    await may(ctx, 'reach.create_topup');
    return startTopup(ctx, body.amountCents, body.returnPath);
  }),

  handle(checkTopup, async ({ params }, ctx) =>
    confirmTopup(ctx, await may(ctx, 'reach.check_topup'), params.id),
  ),

  handle(reserveBalance, async ({ body }, ctx) =>
    reserve(ctx, await may(ctx, 'reach.reserve_balance'), {
      cents: body.cents,
      what: body.what,
      toSelf: body.toSelf,
      reference: body.reference ?? uuidv7(),
    }),
  ),

  handle(settleBalance, async ({ body }, ctx) =>
    settle(ctx, await may(ctx, 'reach.settle_balance'), body.reservationId, body.cents),
  ),

  handle(carryAiCost, async ({ body }, ctx) =>
    carry(ctx, await may(ctx, 'reach.carry_ai_cost'), body.micros, body.reference),
  ),

  handle(reverseBalance, async ({ body }, ctx) => ({
    balanceCents: await reverse(ctx, await may(ctx, 'reach.reverse_balance'), body.entryId),
  })),
];
