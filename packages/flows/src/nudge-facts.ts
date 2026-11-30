import type { Ctx } from '@buffcore/server';
import { FlowEntity } from './flow-entity.ts';
import { want } from './flow-step.ts';
import { FIRST_NOTE, type PAID, TRIAL_ENDED, TRIAL_NUDGE } from './nudge-vocabulary.ts';
import { stepKey } from './playbook-vocabulary.ts';
import { peekAudience } from './update-audience.ts';

type Event = typeof FIRST_NOTE | typeof PAID;
type Facts = { connected: boolean; people: string[] };

async function facts(ctx: Ctx, name: Event, ids?: readonly string[]) {
  const answer = await want<Facts>(ctx, 'contacts.event_facts', {
    query: { name, ...(ids ? { ids: ids.join(',') } : {}) },
  });
  return 'done' in answer ? answer.done : null;
}

export async function firstNoteConnected(ctx: Ctx) {
  return Boolean((await facts(ctx, FIRST_NOTE))?.connected);
}

export async function eventPeople(ctx: Ctx, name: Event, ids: readonly string[]) {
  const people = new Set<string>();
  for (let i = 0; i < ids.length; i += 100) {
    const found = await facts(ctx, name, ids.slice(i, i + 100));
    if (!found) return null;
    for (const id of found.people) people.add(id);
  }
  return people;
}

export async function oldTrial(ctx: Ctx, accountId: string) {
  const candidates = await ctx.em.find(FlowEntity, {
    accountId,
    state: 'on',
    trigger: 'event',
    source: 'owner',
    playbook: null,
    name: { $in: ['Follow up after a trial ends', 'Seguimiento al terminar una prueba'] },
  });
  return candidates.find((flow) => flow.triggerSettings.event === TRIAL_ENDED);
}

export async function offerNeed(ctx: Ctx) {
  const agreed = (await peekAudience(ctx, {}, 'offers', 1)).agreed;
  if (agreed > 0) return null;
  return { topic: 'offers', agreed, askable: (await peekAudience(ctx, {}, 'updates', 1)).agreed };
}

export const monthWords = (ctx: Ctx, business: string) => ({
  title: ctx.t(stepKey(TRIAL_NUDGE, 'mail-2', 'month'), { business }),
  body: ctx.t(stepKey(TRIAL_NUDGE, 'mail-2', 'month.body'), { business }),
});
