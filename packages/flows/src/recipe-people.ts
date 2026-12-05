import type { Ctx } from '@buffcore/server';
import { type Run, RunEntity, RunStepEntity } from './flow-entity.ts';
import { want } from './flow-step.ts';
import { howEnded } from './run-ends.ts';

/** How many people of each group are named: the rest are counted. */
export const PEOPLE_SHOWN = 30;

/** What `contacts.find` answers that a name needs. */
interface Found {
  name: string | null;
  email: string | null;
  /** Their own zone (their file's, phone's or the business's); none for a person it doesn't know. */
  zone: { name: string } | null;
}

/**
 * A run's person by the name `contacts` has for them, or their address, or nothing, and their zone;
 * `contacts` not being there is no name and no zone.
 */
async function personOf(ctx: Ctx, run: Run) {
  const found = await want<Found>(ctx, 'contacts.find', { query: { id: run.subjectId } });
  if ('missing' in found) return { name: '', zone: null };
  return { name: found.done.name ?? found.done.email ?? '', zone: found.done.zone?.name ?? null };
}

const nameOf = async (ctx: Ctx, run: Run): Promise<string> => (await personOf(ctx, run)).name;

/**
 * Those a stop rule took out early (C-138), latest first: a reply apart, the rest with why. An end no
 * stop rule made (an unopened email) is in neither.
 */
async function endedPeople(ctx: Ctx, accountId: string, flowId: string) {
  const ended = await ctx.em.find(
    RunEntity,
    { accountId, flowId, subjectKind: 'contact', state: 'ended' },
    { orderBy: { endedAt: 'desc' }, limit: PEOPLE_SHOWN * 2 },
  );
  const ends = await howEnded(ctx, accountId, ended);
  const replied = [];
  const stopped = [];
  for (const run of ended) {
    const end = ends.get(run.id);
    if (!end) continue;
    const person = { id: run.subjectId, name: await nameOf(ctx, run), at: end.at.toISOString() };
    if (end.why === 'replied') replied.push(person);
    else stopped.push({ ...person, why: end.why, event: end.event });
  }
  return { replied: replied.slice(0, PEOPLE_SHOWN), stopped: stopped.slice(0, PEOPLE_SHOWN) };
}

/**
 * What each held run's send waits for (C-144): its template's variable with no value, from the step
 * it is held at (`variableEmpty`, detail `name`); nothing for a run held for another reason.
 */
async function heldFor(ctx: Ctx, accountId: string, runs: readonly Run[]) {
  const held = runs.filter((run) => run.state === 'held');
  const found = new Map<string, string>();
  if (held.length === 0) return found;
  const steps = await ctx.em.find(RunStepEntity, {
    accountId,
    runId: { $in: held.map((run) => run.id) },
    reason: 'variableEmpty',
  });
  for (const run of held) {
    const at = steps.find((one) => one.runId === run.id && one.position === run.position);
    if (at?.detail.name) found.set(run.id, at.detail.name);
  }
  return found;
}

/**
 * Who is in a flow, who finished it (C-068) and who it stopped for early (C-138): the latest of each,
 * by name, and how many finished beyond them. A run about an event, not a person, is not listed.
 * Names are asked one at a time: each is an audited read of that person.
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
  const waitsFor = await heldFor(ctx, accountId, going);
  const inIt = [];
  for (const run of going) {
    const { name, zone } = await personOf(ctx, run);
    inIt.push({
      id: run.subjectId,
      name,
      held: run.state === 'held',
      heldFor: waitsFor.get(run.id) ?? null,
      nextAt: run.waitEvent ? null : (run.nextAt?.toISOString() ?? null),
      // Their own zone (C-138), so the next step reads in their time.
      zone,
    });
  }
  const finished = [];
  for (const run of done) finished.push({ id: run.subjectId, name: await nameOf(ctx, run) });
  return {
    inIt,
    finished,
    finishedMore: Math.max(0, finishedAll - finished.length),
    ...(await endedPeople(ctx, accountId, flowId)),
  };
}
