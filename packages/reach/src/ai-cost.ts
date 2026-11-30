import type { Ctx } from '@buffcore/server';
import { flushOrConflict } from '@buffcore/server';
import { MICROS_PER_CENT } from './balance-words.ts';
import { AiCostEntity, BalanceEntryEntity } from './entity.ts';
import { alone, ensureLedger, spendWhatIsThere } from './ledger.ts';

/**
 * Carry what one sort or draft of the AI cost (C-022), in millionths of a dollar, toward the next cent.
 * The cost is added to the workspace's total once for each `reference`; each time the total reaches
 * a whole cent, one cent is drawn from the balance as its own line (what `ai`), and the rest stays
 * for the next. Nothing is rounded up, and nothing is drawn while the total is under a cent. One
 * workspace at a time, so two costs at the same moment cannot draw the same cent twice. A balance
 * that cannot pay a cent draws nothing and keeps owing it, never going below zero. Answers what this
 * call drew and what is carried now.
 */
export function carryAiCost(
  ctx: Ctx,
  accountId: string,
  micros: number,
  reference: string,
): Promise<{ drawnCents: number; carriedMicros: number }> {
  return alone(ctx, accountId, async (own) => {
    await ensureLedger(own, accountId);
    if (!(await own.em.findOne(AiCostEntity, { accountId, reference }))) {
      own.em.create(AiCostEntity, { accountId, reference, micros });
      await flushOrConflict(own.em);
    }
    const [row] = await own.em.execute<{ total: string }[]>(
      'select coalesce(sum(micros), 0)::bigint as total from reach_ai_cost where account_id = ?',
      [accountId],
    );
    const total = Number(row?.total ?? 0);
    const before = await own.em.count(BalanceEntryEntity, { accountId, kind: 'draw', what: 'ai' });
    const owed = Math.floor(total / MICROS_PER_CENT) - before;
    let drawn = 0;
    // Each cent has its own reference, so a cent is never drawn twice whatever happens to this call.
    while (drawn < owed) {
      const cents = await spendWhatIsThere(own, accountId, 'ai', 1, `ai:${before + drawn + 1}`);
      if (cents === 0) break;
      drawn += 1;
    }
    return { drawnCents: drawn, carriedMicros: total - (before + drawn) * MICROS_PER_CENT };
  });
}
