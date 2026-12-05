import { AppError } from '@buffcore/server';
import type { z } from 'zod';
import type { decideSettings, waitSettings } from './flow-contract.ts';
import { RunStepEntity } from './flow-entity.ts';
import { alertStep, tagStep, updateStep } from './flow-person.ts';
import { sendStep } from './flow-send.ts';
import { type Outcome, type StepContext, type StepKind, skippedFor, want } from './flow-step.ts';
import type { StepKind as KindName } from './flow-vocabulary.ts';
import { asWords } from './run-data.ts';
import { nextClock } from './trigger-time.ts';
import { stopIfUnopened } from './welcome-run.ts';

const MINUTE = 60_000;

/**
 * The person's own zone, as a time trigger finds it (`trigger-routes.ts`): `contacts` always says one
 * for a person it knows (their file's, their phone's, else the business's own); UTC for a run about an
 * event, or where `contacts` can't say.
 */
async function zoneOf({ ctx, run }: StepContext): Promise<string> {
  if (run.subjectKind !== 'contact') return 'UTC';
  const found = await want<{ zone: { name: string } | null }>(ctx, 'contacts.find', {
    query: { id: run.subjectId },
  });
  return ('done' in found && found.done.zone?.name) || 'UTC';
}

/**
 * A wait step: until a time, for a while, until an event (with the time it gives up at, if it has one),
 * or until the next time of day on the person's own clock (C-138).
 */
const waitStep: StepKind = async (given) => {
  const { run, step, now, steps } = given;
  const settings = step.settings as z.infer<typeof waitSettings>;
  if ('minutes' in settings) {
    if (run.data.welcome !== 'yes')
      return { do: 'wait', until: new Date(now.getTime() + settings.minutes * MINUTE) };
    const minutes =
      steps
        ?.slice(0, step.position + 1)
        .reduce(
          (sum, item) => sum + (item.kind === 'wait' ? Number(item.settings.minutes ?? 0) : 0),
          0,
        ) ?? settings.minutes;
    const until = new Date(run.startedAt.getTime() + minutes * MINUTE);
    return until > now
      ? { do: 'wait', until }
      : { do: 'next', result: 'done', reason: 'waitedTime' };
  }
  if ('until' in settings) return { do: 'wait', until: new Date(settings.until) };
  if ('at' in settings) {
    const zone = await zoneOf(given);
    return { do: 'wait', until: nextClock(zone, settings.at, settings.weekdays, now) };
  }
  return {
    do: 'wait',
    event: settings.event,
    ...(settings.withinMinutes
      ? { until: new Date(now.getTime() + settings.withinMinutes * MINUTE) }
      : {}),
  };
};

/** Whether the person has the tag, asked of `contacts` by key; null when it cannot be asked. */
async function hasTag({ ctx, run }: StepContext, tag: string): Promise<boolean | string> {
  const found = await want<{ id: string | null; tags: string[] }>(ctx, 'contacts.find', {
    query: { id: run.subjectId },
  });
  if ('missing' in found) return found.missing;
  return found.done.tags.includes(tag);
}

/**
 * Whether the person did what the nearest wait before this step waited for (C-138): that wait's step,
 * kept with the run, says the event came (`waitedEvent`) and not that it gave up. The event, or none
 * when the wait before it waits for no event.
 */
async function waited({ ctx, run, step, steps }: StepContext) {
  const wait = (steps ?? []).findLast((one) => one.position < step.position && one.kind === 'wait');
  if (!wait || !('event' in wait.settings)) return { event: '', came: false };
  const kept = await ctx.em.findOne(RunStepEntity, { runId: run.id, position: wait.position });
  return { event: String(wait.settings.event), came: kept?.reason === 'waitedEvent' };
}

/** A decide step is a rule for now (the AI's choice is C-022): it goes on, or ends the run. */
const decideStep: StepKind = async (given) => {
  const settings = given.step.settings as z.infer<typeof decideSettings>;
  const { when } = settings;
  if ('unopened' in when) {
    // Unopened ends it unless she chose Go on (C-138); a flow kept before then says End here.
    const unopened = await stopIfUnopened(given);
    return unopened.do === 'end' && settings.ifMatch === 'go'
      ? { do: 'next', result: 'done', reason: 'decideGo' }
      : unopened;
  }
  let matched: boolean;
  if ('waited' in when) {
    const found = await waited(given);
    const choice = found.came ? settings.ifMatch : settings.otherwise;
    const outcome: Outcome =
      choice === 'end'
        ? { do: 'end', reason: 'decideEnd' }
        : { do: 'next', result: 'done', reason: 'decideGo' };
    // The event they did, kept with the step, so who it stopped for says why.
    return found.came ? { ...outcome, detail: { waited: found.event } } : outcome;
  }
  if ('tag' in when) {
    if (given.run.subjectKind !== 'contact')
      return { do: 'next', result: 'skipped', reason: 'noPerson' };
    const had = await hasTag(given, when.tag);
    if (typeof had === 'string') return skippedFor(had);
    matched = had;
  } else {
    // A number her product sent reads as its digits (C-135).
    matched = asWords(given.run.data[when.data]) === when.equals;
  }
  const choice = matched ? settings.ifMatch : settings.otherwise;
  return choice === 'end'
    ? { do: 'end', reason: 'decideEnd' }
    : { do: 'next', result: 'done', reason: 'decideGo' };
};

/** The step kinds the engine has. */
export const KINDS: Record<KindName, StepKind> = {
  wait: waitStep,
  decide: decideStep,
  send: sendStep,
  tag: tagStep,
  update: updateStep,
  alert: alertStep,
};

/**
 * Run a step. A run an event started has no one signed in for it, so the other packages refuse its calls
 * (401): the step is skipped and says so, and the run goes on, rather than failing and trying again for ever.
 */
export async function runKind(given: StepContext): Promise<Outcome> {
  try {
    return await KINDS[given.step.kind](given);
  } catch (error) {
    if (error instanceof AppError && error.status === 401) {
      return { do: 'next', result: 'skipped', reason: 'noAccess' };
    }
    throw error;
  }
}
