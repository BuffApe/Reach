import type { Ctx } from '@buffcore/server';
import { RunStepEntity } from './flow-entity.ts';
import { type Outcome, type StepContext, want } from './flow-step.ts';
import type { StopRules } from './stop-rules.ts';
import { repliesToMessages } from './welcome-message-facts.ts';

/** The steps a stop rule is checked before: what reaches the person, and a choice about them. */
const CHECKED: readonly string[] = ['send', 'alert', 'decide'];

const MINUTE = 60_000;

/** Whether her product said the person did the event (since a moment, or ever); null when it can't be asked. */
async function did(ctx: Ctx, name: string, person: string, since?: Date) {
  const answer = await want<{ people: string[] }>(ctx, 'contacts.event_facts', {
    query: { name, ids: person, ...(since ? { since: since.toISOString() } : {}) },
  });
  return 'done' in answer ? answer.done.people.includes(person) : null;
}

/** The emails this run sent, by `channels`' ID: what a reply answers. */
async function sentBy(ctx: Ctx, run: StepContext['run']) {
  const sent = await ctx.em.find(RunStepEntity, {
    accountId: run.accountId,
    runId: run.id,
    kind: 'send',
    reason: 'sent',
  });
  return sent.flatMap((one) => (one.detail.message ? [one.detail.message] : []));
}

/**
 * A flow's stop rules (C-138), asked again before each send, alert or decide step of a run about a
 * person, so a change reaches the people in it from their next step: her product's events first, then
 * a reply to an email it sent. A nudge counts an event at any time and waits a minute when `contacts`
 * can't answer, as it always did; any other flow counts what happened since the run started, and goes
 * on when it can't ask. Nothing when the run goes on.
 */
export async function stopFor(
  given: StepContext,
  rules: StopRules,
  nudge: boolean,
): Promise<Outcome | undefined> {
  const { ctx, run, step, now } = given;
  if (!CHECKED.includes(step.kind) || run.subjectKind !== 'contact') return;
  for (const event of rules.events) {
    const done = await did(ctx, event, run.subjectId, nudge ? undefined : run.startedAt);
    if (done === null && nudge) return { do: 'wait', until: new Date(now.getTime() + MINUTE) };
    if (done) return { do: 'end', reason: 'stopEvent', detail: { event } };
  }
  if (!rules.reply) return;
  const ids = await sentBy(ctx, run);
  if (ids.length > 0 && (await repliesToMessages(ctx, ids)).length > 0) {
    return { do: 'end', reason: 'stopReply' };
  }
}
