import { createHash, randomBytes } from 'node:crypto';
import { AppError, type Ctx, flushOrConflict } from '@buffcore/server';
import type { z } from 'zod';
import { type EventSource, EventSourceEntity } from './entity.ts';
import type { createEventSource, eventSource } from './event-contract.ts';
import { type Caller, refuse } from './roles.ts';
import { AGAIN, EVENT_KEY_PREFIX } from './vocabulary.ts';

/** What the key is kept as: nothing but this hash, so the key itself reaches no query, log or row. */
export const hashOf = (key: string) => createHash('sha256').update(key).digest('hex');

/** The same answer for a key that is wrong, stopped or unknown, so it tells a guesser nothing. */
export const keyRefused = () =>
  new AppError({
    code: 'unauthenticated',
    status: 401,
    messageKey: 'contacts.errors.keyRefused',
  });

/** A source as the screen shows it. */
export const viewOfSource = (row: EventSource): z.infer<typeof eventSource> => ({
  id: row.id,
  name: row.name,
  hint: row.keyHint,
  createdAt: row.createdAt.toISOString(),
});

/** Her product's key that works now, or null. */
export const activeSource = (ctx: Ctx, accountId: string) =>
  ctx.em.findOne(EventSourceEntity, { accountId, status: 'active' }, { orderBy: { id: 'desc' } });

/** The source a key belongs to, when it works; a wrong or stopped key is refused. */
export async function sourceOfKey(ctx: Ctx, key: string) {
  const found = await ctx.em.findOne(EventSourceEntity, { keyHash: hashOf(key) });
  if (found?.status !== 'active') throw keyRefused();
  return found;
}

/** Make her product's key. The key is in the answer once: only its hash is kept. */
export async function makeSource(
  ctx: Ctx,
  caller: Caller,
  body: z.infer<typeof createEventSource.body>,
) {
  if (await activeSource(ctx, caller.accountId)) throw refuse(409, 'contacts.errors.keyExists');
  const key = `${EVENT_KEY_PREFIX}${randomBytes(24).toString('hex')}`;
  const row = ctx.em.create(EventSourceEntity, {
    accountId: caller.accountId,
    name: body.name,
    keyHash: hashOf(key),
    keyHint: key.slice(-4),
    status: 'active',
    createdAt: new Date(),
    createdBy: caller.userId || null,
  });
  await flushOrConflict(ctx.em, AGAIN);
  return { source: viewOfSource(row), key };
}

/** Stop her product's key at once. Nothing to stop answers nothing. */
export async function stopSource(ctx: Ctx, caller: Caller) {
  const row = await activeSource(ctx, caller.accountId);
  if (!row) return { source: null };
  row.status = 'revoked';
  await flushOrConflict(ctx.em, AGAIN);
  return { source: viewOfSource(row) };
}
