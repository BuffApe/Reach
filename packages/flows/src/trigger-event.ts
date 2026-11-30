import type { Ctx } from '@buffcore/server';
import { FlowEntity, RunEntity } from './flow-entity.ts';
import { queueRun } from './flow-queue.ts';
import { startRun } from './flow-start.ts';
import { lockNudges } from './nudge-run.ts';
import { FIRST_NOTE, isNudge, PAID, TRIAL_ENDED } from './nudge-vocabulary.ts';
import { BETA_FEEDBACK, BETA_JOINED } from './once-vocabulary.ts';
import { lockWelcome, SIGN_UP, WELCOME } from './playbook-welcome.ts';
import { ownerContext } from './waitlist-store.ts';

/**
 * The hook point `contacts` hands every event received to, in the write that took it. Named, not imported:
 * `flows` answers it by this name in `contributes`, and where `contacts` is not there the answer is skipped.
 */
export const EVENT_TAKEN = 'contacts.event_taken';

/** What `contacts` hands over: the event's name, who it is about, which row it is, and when it happened. */
export interface EventTaken {
  accountId: string;
  name: string;
  personId: string;
  created: boolean;
  eventId: string;
  at: Date;
}

/**
 * An event came in from the business's product. Every flow that is on and starts on an event of that name
 * starts a run for the person it is about, and every run of theirs waiting for an event of that name goes
 * on. It is all written in the event's own transaction, so it commits with the event or not at all. The
 * same event twice (same name, person and time) is one run for each flow: the ref says so, so a product
 * that sends it again finds the run already there.
 */
export async function hear(ctx: Ctx, event: EventTaken) {
  const { accountId, name, personId, eventId, at } = event;
  if (name === SIGN_UP) await lockWelcome(ctx, accountId);
  if ([SIGN_UP, TRIAL_ENDED, FIRST_NOTE, PAID].includes(name)) await lockNudges(ctx, accountId);
  const starts = await ctx.em.find(FlowEntity, { accountId, state: 'on', trigger: 'event' });
  const series = name === SIGN_UP ? starts.find((flow) => flow.playbook === WELCOME) : undefined;
  const since = series?.triggerSettings.welcomeStartsAt;
  const entersSeries =
    series && event.created && (typeof since !== 'string' || at >= new Date(since));
  for (const flow of starts) {
    if (flow.triggerSettings.event !== name) continue;
    const nudge = isNudge(flow.playbook);
    if (nudge && !(await entersNudge(ctx, accountId, flow.triggerSettings, personId, at))) continue;
    const welcome = flow.playbook === WELCOME;
    if (welcome && !entersSeries) continue;
    if (entersSeries && flow.playbook === 'checkin') continue;
    const beta = name === BETA_JOINED && flow.playbook === BETA_FEEDBACK;
    const betaSince = flow.triggerSettings.betaStartsAt;
    if (beta && typeof betaSince === 'string' && at < new Date(betaSince)) continue;
    const acting = beta ? await ownerContext(ctx, accountId) : ctx;
    if (!acting) continue;
    await startRun(acting, flow, {
      subject: { kind: 'contact', id: personId },
      ref: nudge
        ? `nudge:${flow.playbook}:${personId}`
        : welcome
          ? `welcome:${personId}`
          : beta
            ? `beta:${personId}`
            : `event:${name}:${personId}:${at.toISOString()}`,
      data: { event: eventId },
    });
  }
  const waiting = await ctx.em.find(RunEntity, {
    accountId,
    state: 'waiting',
    subjectKind: 'contact',
    subjectId: personId,
    waitEvent: name,
  });
  for (const run of waiting) await queueRun(ctx, run, 'event');
}

async function entersNudge(
  ctx: Ctx,
  accountId: string,
  settings: Record<string, unknown>,
  personId: string,
  at: Date,
) {
  const { nudgeStartsAt, nudgeOldId } = settings;
  if (typeof nudgeStartsAt === 'string' && at < new Date(nudgeStartsAt)) return false;
  return (
    typeof nudgeOldId !== 'string' ||
    !(await ctx.em.findOne(
      RunEntity,
      {
        accountId,
        flowId: nudgeOldId,
        subjectKind: 'contact',
        subjectId: personId,
      },
      { fields: ['id'] },
    ))
  );
}

/** What `flows` contributes to `contacts`: its answer to every event received. */
export const answerEvents = { to: EVENT_TAKEN, answer: hear };
