import type { Ctx } from '@buffcore/server';
import type { z } from 'zod';
import type { aiSwitch } from './contract.ts';
import { AiActionEntity } from './entity.ts';

type Switch = z.infer<typeof aiSwitch>;

/** The newest switch row of a workspace: its state is the workspace's. */
const latest = (ctx: Ctx, accountId: string) =>
  ctx.em.findOne(
    AiActionEntity,
    { accountId, kind: 'switch' },
    { orderBy: { at: 'desc', id: 'desc' } },
  );

/** Whether the AI is on, and who last changed it and when. On until the Owner turns it off. */
export async function stateOf(ctx: Ctx, accountId: string): Promise<Switch> {
  const row = await latest(ctx, accountId);
  return row
    ? { on: row.enabled, by: row.memberId, at: row.at.toISOString() }
    : { on: true, by: null, at: null };
}

/**
 * Turn the AI off or on, as an event in the record: who, when, and which. Asking for the state it
 * is already in keeps nothing new, so the record says who turned it off, not who asked again.
 */
export async function switchTo(
  ctx: Ctx,
  accountId: string,
  memberId: string,
  on: boolean,
): Promise<Switch> {
  const now = await stateOf(ctx, accountId);
  if (now.on === on) return now;
  ctx.em.create(AiActionEntity, {
    accountId,
    kind: 'switch',
    enabled: on,
    memberId,
    at: new Date(),
  });
  await ctx.em.flush();
  return stateOf(ctx, accountId);
}
