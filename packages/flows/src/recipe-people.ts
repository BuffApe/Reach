import type { Ctx } from '@buffcore/server';
import { type Run, RunEntity } from './flow-entity.ts';
import { want } from './flow-step.ts';

/** How many people of each group are named: the rest are counted. */
export const PEOPLE_SHOWN = 30;

/** What `contacts.find` answers that a name needs. */
interface Found {
  name: string | null;
  email: string | null;
}

/** A run's person by the name `contacts` has for them, or their address, or nothing; `contacts` not being there is nothing too. */
async function nameOf(ctx: Ctx, run: Run): Promise<string> {
  const found = await want<Found>(ctx, 'contacts.find', { query: { id: run.subjectId } });
  if ('missing' in found) return '';
  return found.done.name ?? found.done.email ?? '';
}

/**
 * Who is in a flow and who finished it (C-068): the latest of each, by name, and how many finished
 * beyond them. A run about an event, not a person, is not listed. Names are asked one at a time:
 * each is an audited read of that person.
 */
export async function flowPeople(ctx: Ctx, accountId: string, flowId: string) {
  const where = { accountId, flowId, subjectKind: 'contact' as const };
  const order = { orderBy: { startedAt: 'desc' as const }, limit: PEOPLE_SHOWN };
  const going = await ctx.em.find(
    RunEntity,
    { ...where, state: { $in: ['running', 'waiting', 'held'] } },
    order,
  );
  const done = await ctx.em.find(RunEntity, { ...where, state: 'done' }, order);
  const finishedAll = await ctx.em.count(RunEntity, { ...where, state: 'done' });
  const inIt = [];
  for (const run of going) {
    inIt.push({
      id: run.subjectId,
      name: await nameOf(ctx, run),
      held: run.state === 'held',
      nextAt: run.waitEvent ? null : (run.nextAt?.toISOString() ?? null),
    });
  }
  const finished = [];
  for (const run of done) finished.push({ id: run.subjectId, name: await nameOf(ctx, run) });
  return { inIt, finished, finishedMore: Math.max(0, finishedAll - finished.length) };
}
