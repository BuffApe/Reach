import { AppError } from '@buffcore/server';
import type { z } from 'zod';
import type { decideSettings, waitSettings } from './flow-contract.ts';
import { alertStep, tagStep, updateStep } from './flow-person.ts';
import { sendStep } from './flow-send.ts';
import { type Outcome, type StepContext, type StepKind, skippedFor, want } from './flow-step.ts';
import type { StepKind as KindName } from './flow-vocabulary.ts';

import { stopIfUnopened } from './welcome-run.ts';

const MINUTE = 60_000;

/** A wait step: until a time, for a while, or until an event (with the time it gives up at, if it has one). */
const waitStep: StepKind = async ({ run, step, now, steps }) => {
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

/** A decide step is a rule for now (the AI's choice is C-022): it goes on, or ends the run. */
const decideStep: StepKind = async (given) => {
  const settings = given.step.settings as z.infer<typeof decideSettings>;
  const { when } = settings;
  if ('unopened' in when) return stopIfUnopened(given);
  let matched: boolean;
  if ('tag' in when) {
    if (given.run.subjectKind !== 'contact')
      return { do: 'next', result: 'skipped', reason: 'noPerson' };
    const had = await hasTag(given, when.tag);
    if (typeof had === 'string') return skippedFor(had);
    matched = had;
  } else {
    matched = given.run.data[when.data] === when.equals;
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
