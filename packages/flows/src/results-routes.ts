import { type Ctx, callerAccountId, flushOrConflict, forbidden, handle } from '@buffcore/server';
import { UpdateDeliveryEntity } from './delivery-entity.ts';
import { want } from './flow-step.ts';
import { isHeldByReach, pausedByReach, resume } from './pause.ts';
import {
  getUpdateResultPeople,
  getUpdateResults,
  homeTile,
  resumeSending,
} from './results-contract.ts';
import { resultsOf } from './results-read.ts';
import { pausedViewOf, sentFacts, tileOf } from './results-views.ts';
import { may } from './rights.ts';
import { supportOf } from './support.ts';
import { findUpdate, nameOf } from './update-views.ts';
import { RESULT_NAMES } from './update-vocabulary.ts';

const account = (ctx: Ctx) => {
  const accountId = callerAccountId(ctx);
  if (!accountId) throw forbidden();
  return accountId;
};

/** The copies a count is made of: each count is one outcome (opened and clicked are an email that was delivered too). */
const WHERE = {
  opened: { outcome: { $in: ['opened', 'clicked'] } },
  clicked: { outcome: 'clicked' },
  replied: { replied: true },
  bounced: { outcome: 'bounced' },
  complained: { outcome: 'complained' },
} as const;

export const resultsRoutes = [
  handle(getUpdateResults, async ({ params }, ctx) => {
    const accountId = account(ctx);
    const update = await findUpdate(ctx, accountId, params.id);
    const result = await resultsOf(ctx, update);
    await flushOrConflict(ctx.em);
    const facts = await sentFacts(ctx, update);
    return {
      subject: update.subject,
      sent: result?.sent ?? 0,
      sentAt: facts.sentAt,
      delivered: result?.delivered ?? 0,
      opened: result?.opened ?? 0,
      clicked: result?.clicked ?? 0,
      bounced: result?.bounced ?? 0,
      complained: result?.complained ?? 0,
      replied: result?.replied ?? 0,
      spentCents: facts.spentCents,
      updatedAt: result?.updatedAt.toISOString() ?? null,
      paused: await pausedViewOf(ctx, accountId),
    };
  }),

  handle(getUpdateResultPeople, async ({ params, query }, ctx) => {
    const accountId = account(ctx);
    const update = await findUpdate(ctx, accountId, params.id);
    await resultsOf(ctx, update);
    await flushOrConflict(ctx.em);
    const where = { accountId, updateId: update.id, status: 'sent' as const, ...WHERE[query.kind] };
    const total = await ctx.em.count(UpdateDeliveryEntity, where);
    const copies = await ctx.em.find(UpdateDeliveryEntity, where, {
      orderBy: { scheduledAt: 'asc', id: 'asc' },
      limit: RESULT_NAMES,
    });
    // Names are asked of `contacts` one at a time, each an audited read; without it the list has no names.
    const people = [];
    for (const copy of copies) {
      const found = await want<{ name: string | null; email: string | null }>(
        ctx,
        'contacts.find',
        { query: { id: copy.contactId } },
      );
      if ('missing' in found) break;
      people.push({
        id: copy.contactId,
        name: nameOf({ name: found.done.name ?? '', email: found.done.email }),
      });
    }
    return { total, people };
  }),

  handle(resumeSending, async (_req, ctx) => {
    const accountId = await may(ctx, 'flows.resume_sending');
    // Reach's team holds this pause: the team can't lift it by any way round, so the route refuses it (C-130).
    if (await isHeldByReach(ctx, accountId)) throw pausedByReach(await supportOf(ctx));
    await resume(ctx, accountId, new Date());
    await flushOrConflict(ctx.em);
    return { paused: await pausedViewOf(ctx, accountId) };
  }),

  // Home's tile, asked by key from `reach`: paused, or an update that could not go out, or nothing.
  handle(homeTile, async (_req, ctx) => {
    const accountId = account(ctx);
    const tile = await tileOf(ctx, accountId);
    await flushOrConflict(ctx.em);
    return { tile };
  }),
];
