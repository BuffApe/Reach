import type { z } from 'zod';
import type { alertSettings, tagSettings, updateSettings } from './flow-contract.ts';
import { type Outcome, type StepContext, type StepKind, skippedFor, want } from './flow-step.ts';
import { memberOf } from './flow-system.ts';
import { nudgeRun } from './nudge-run.ts';

/**
 * The person a run is about, as `contacts` knows them (a merged person answers as the one they became):
 * their ID, or the outcome that skips the step (no person in this run or in the workspace, or no `contacts`).
 */
async function personOf({ ctx, run }: StepContext): Promise<string | Outcome> {
  if (run.subjectKind !== 'contact') return { do: 'next', result: 'skipped', reason: 'noPerson' };
  const found = await want<{ id: string | null }>(ctx, 'contacts.find', {
    query: { id: run.subjectId },
  });
  if ('missing' in found) return skippedFor(found.missing);
  return found.done.id ?? { do: 'next', result: 'skipped', reason: 'noPerson' };
}

/** A tag step: the person gets the tag, asked of `contacts` by key; the same tag again changes nothing. */
export const tagStep: StepKind = async (given) => {
  const person = await personOf(given);
  if (typeof person !== 'string') return person;
  const { tag } = given.step.settings as z.infer<typeof tagSettings>;
  const tagged = await want(given.ctx, 'contacts.add_tag', {
    params: { id: person },
    body: { tag },
  });
  if ('missing' in tagged) return skippedFor(tagged.missing);
  return { do: 'next', result: 'done', reason: 'tagged', detail: { tag } };
};

/** An update step: one detail of the person (their name or time zone) is written; the same value again changes nothing. */
export const updateStep: StepKind = async (given) => {
  const person = await personOf(given);
  if (typeof person !== 'string') return person;
  const { field, value } = given.step.settings as z.infer<typeof updateSettings>;
  const changed = await want(given.ctx, 'contacts.update_person', {
    params: { id: person },
    body: { [field]: value },
  });
  if ('missing' in changed) return skippedFor(changed.missing);
  return { do: 'next', result: 'done', reason: 'updated', detail: { field, value } };
};

/**
 * An alert step: the team is told through `conversations.alert`, by key, with the step's own words and who
 * the run is about (no one else's words). Until that is offered (C-024) the run keeps a plain note of what it
 * would have said, which is where the team reads it. The reference is the run and the step, so a retry
 * never alerts twice. A nudge tells one member: the one signed in, or for a run her product started
 * (C-135), the one who turned the flow on. The plain note needs no one and is left either way.
 */
export const alertStep: StepKind = async ({ ctx, run, step }) => {
  const { text } = step.settings as z.infer<typeof alertSettings>;
  const told = await want(ctx, 'conversations.alert', {
    body: {
      text,
      ref: `flow-run-${run.id}-${step.position}`,
      ...(run.subjectKind === 'contact' ? { personId: run.subjectId } : {}),
      ...(nudgeRun(run) && memberOf(ctx) ? { memberId: memberOf(ctx) } : {}),
    },
  });
  if ('missing' in told) {
    return { do: 'next', result: 'done', reason: 'alertNoted', detail: { text } };
  }
  return { do: 'next', result: 'done', reason: 'alerted', detail: { text } };
};
