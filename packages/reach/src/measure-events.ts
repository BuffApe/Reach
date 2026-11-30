import { uuidv7 } from '@buffcore/db';
import { EVENTS_SQL, insertEvents } from '@buffcore/modules/events';
import type { Ctx } from '@buffcore/server';
import { MARKUP_PERCENT } from './markup.ts';

/**
 * The success numbers (C-041): what Reach writes about how a workspace is doing, as events in
 * BuffCore's own store. Names and numbers only, never a word anyone wrote. Each says what it means
 * in `description` of the reach module.
 */
export const MEASURES = {
  signedUp: 'reach.signed_up',
  firstMessage: 'reach.first_message_sent',
  sendCounted: 'reach.send_counted',
  replyCounted: 'reach.reply_counted',
  cost: 'reach.cost_recorded',
} as const;

/** What the workspace measures are about, and what each counted message is about (channels' noun). */
export const WORKSPACE = 'workspace';
export const MESSAGE = 'message';

/** The kinds of line a message goes on, as `channels` names them (extensions don't import one another). */
export const CHANNELS = ['email', 'phone', 'push', 'in_app'] as const;

/** What it cost us for what a workspace was charged: the markup taken back off (Q19, C-122). */
export const costOf = (chargedCents: number) =>
  Math.round(((chargedCents * 100) / (100 + MARKUP_PERCENT)) * 10_000) / 10_000;

/**
 * Write one measure for a workspace, in the transaction of `ctx.em`, so it commits with what it is
 * about. It belongs to the workspace (`accountId`); `about` says what it is about (the workspace unless
 * it names a message).
 */
export async function announce(
  ctx: Ctx,
  accountId: string,
  name: string,
  props: Record<string, string | number | boolean> = {},
  { at = new Date(), about = { type: WORKSPACE, id: accountId } } = {},
) {
  const { rejected } = await insertEvents(ctx, [
    {
      id: uuidv7(),
      name,
      at,
      accountId,
      props,
      subject: about,
      surface: 'api',
      appVersion: ctx.app.env.APE_RELEASE,
      platform: 'api',
      locale: ctx.locale,
    },
  ]);
  if (rejected) throw new Error(`Measure "${name}" does not match its declaration`);
}

/** Whether something was already said about a subject (a workspace or a message): once is enough. */
export async function hasSaid(ctx: Ctx, name: string, subjectId: string): Promise<boolean> {
  const rows = await ctx.em.execute<unknown[]>(
    `select 1 from ${EVENTS_SQL.events} e where e.name = ? and e.subject_id = ? limit 1`,
    [name, subjectId],
  );
  return rows.length > 0;
}

/** When a workspace signed up, or null for one that was made before the measure existed. */
export async function signedUpAt(ctx: Ctx, accountId: string): Promise<Date | null> {
  const [row] = await ctx.em.execute<{ at: Date | string }[]>(
    `select e.at from ${EVENTS_SQL.events} e where e.name = ? and e.subject_id = ? order by e.at limit 1`,
    [MEASURES.signedUp, accountId],
  );
  return row ? new Date(row.at) : null;
}

/**
 * Run what reads a measure and then writes the next one for the same workspace one at a time, so
 * two messages told at once don't both be counted. The lock lets go with the transaction.
 */
export function alone<T>(ctx: Ctx, accountId: string, work: (own: Ctx) => Promise<T>): Promise<T> {
  return ctx.em.transactional(async (em) => {
    await em.execute('select pg_advisory_xact_lock(hashtext(?))', [`reach.measure:${accountId}`]);
    return work({ ...ctx, em });
  });
}
