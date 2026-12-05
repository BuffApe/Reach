import type { Ctx } from '@buffcore/server';
import { FlowEntity, RunEntity } from './flow-entity.ts';
import { queueRun } from './flow-queue.ts';
import { startRun } from './flow-start.ts';
import { lockNudges } from './nudge-run.ts';
import { FIRST_NOTE, isNudge, PAID, TRIAL_ENDED } from './nudge-vocabulary.ts';
import { BETA_FEEDBACK, BETA_JOINED } from './once-vocabulary.ts';
import { PendingEntity } from './pending-entity.ts';
import { lockWelcome, SIGN_UP, WELCOME } from './playbook-welcome.ts';
import { MARKS, type RunData } from './run-data.ts';
import { originOf } from './trigger-settings.ts';

/**
 * The hook point `contacts` hands every event received to, in the write that took it. Named, not imported:
 * `flows` answers it by this name in `contributes`, and where `contacts` is not there the answer is skipped.
 */
export const EVENT_TAKEN = 'contacts.event_taken';

/** What `contacts` hands over: the event's name, who it is about, which row it is, when, and what it carried. */
export interface EventTaken {
  accountId: string;
  name: string;
  personId: string;
  created: boolean;
  eventId: string;
  at: Date;
  /** What it carried (C-135): facts a template fills with, a number kept as one. */
  properties?: Readonly<Record<string, string | number | boolean>>;
  /** When the request recorded it (C-135): a flow turned on after that does not start from it. */
  received?: Date;
  /** Who it came from (C-136): her product when left out, Stripe or her waitlist. */
  origin?: string;
}

/**
 * An event came in from the business's product: it is only recorded here, in the event's own write
 * (C-135). A request can't start a flow her product owns, so the worker's own job takes it within
 * seconds (`take-pending.ts`) and starts its runs as the product.
 */
export async function hear(ctx: Ctx, event: EventTaken) {
  ctx.em.create(PendingEntity, {
    accountId: event.accountId,
    kind: 'event',
    personId: event.personId,
    payload: {
      name: event.name,
      eventId: event.eventId,
      created: event.created,
      at: event.at.toISOString(),
      properties: { ...(event.properties ?? {}) },
      origin: event.origin ?? 'product',
    },
    createdAt: new Date(),
  });
}

/**
 * The run's data (C-135): the event's properties, plus `event`, its ID. A number keeps its type; a
 * property named as one of Reach's own marks is left out.
 */
function dataOf(event: EventTaken): RunData {
  const facts = Object.entries(event.properties ?? {}).filter(
    ([key]) => !(MARKS as readonly string[]).includes(key),
  );
  return { ...Object.fromEntries(facts), event: event.eventId };
}

/**
 * An event her product sent, taken by the worker's own job: every flow that is on and starts on an
 * event of that name starts a run for the person it is about, with the event's properties as its
 * data, and every run of theirs waiting for an event of that name goes on. The same event twice (same
 * name, person and time) is one run for each flow: the ref says so, so a product that sends it again
 * finds the run already there.
 */
export async function startFromEvent(ctx: Ctx, event: EventTaken) {
  const { accountId, name, personId, at } = event;
  if (name === SIGN_UP) await lockWelcome(ctx, accountId);
  if ([SIGN_UP, TRIAL_ENDED, FIRST_NOTE, PAID].includes(name)) await lockNudges(ctx, accountId);
  const starts = await ctx.em.find(FlowEntity, { accountId, state: 'on', trigger: 'event' });
  const series = name === SIGN_UP ? starts.find((flow) => flow.playbook === WELCOME) : undefined;
  const since = series?.triggerSettings.welcomeStartsAt;
  const entersSeries =
    series && event.created && (typeof since !== 'string' || at >= new Date(since));
  const origin = event.origin ?? 'product';
  for (const flow of starts) {
    if (flow.triggerSettings.event !== name) continue;
    // Stripe's `order_paid` starts only the flows that start when Stripe says they paid (C-136).
    if (originOf(flow.triggerSettings) !== origin) continue;
    // It was on when the event came in, as when the request started it (C-135 takes it seconds later).
    if (event.received && flow.activatedAt && event.received < flow.activatedAt) continue;
    const nudge = isNudge(flow.playbook);
    if (nudge && !(await entersNudge(ctx, accountId, flow.triggerSettings, personId, at))) continue;
    const welcome = flow.playbook === WELCOME;
    if (welcome && !entersSeries) continue;
    if (entersSeries && flow.playbook === 'checkin') continue;
    const beta = name === BETA_JOINED && flow.playbook === BETA_FEEDBACK;
    const betaSince = flow.triggerSettings.betaStartsAt;
    if (beta && typeof betaSince === 'string' && at < new Date(betaSince)) continue;
    await startRun(ctx, flow, {
      subject: { kind: 'contact', id: personId },
      ref: nudge
        ? `nudge:${flow.playbook}:${personId}`
        : welcome
          ? `welcome:${personId}`
          : beta
            ? `beta:${personId}`
            : `event:${name}:${personId}:${at.toISOString()}`,
      data: dataOf(event),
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
