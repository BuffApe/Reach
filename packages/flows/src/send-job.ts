import { AppError, type Ctx, enqueue, type JobDef } from '@buffcore/server';
import { z } from 'zod';
import type { FlowStep, Run } from './flow-entity.ts';
import { sendStep } from './flow-send.ts';
import type { Outcome } from './flow-step.ts';
import { productContext } from './flow-system.ts';
import { type SendRequest, SendRequestEntity, type SendStatus } from './send-entity.ts';
import {
  DAY_PASSED,
  KEPT_DAYS,
  RETRY_MS,
  SAME_FOR_MS,
  SEND_PER_MINUTE,
} from './send-vocabulary.ts';
import { TemplateEntity } from './template-entity.ts';

const DAY = 86_400_000;

/** Where a request stands while it may still go. */
const DUE: readonly SendStatus[] = ['queued', 'held'];

/**
 * The send as the flow engine's send step takes it (`flow-send.ts`): a run of its own about the person,
 * carrying her product's data, whose one step sends the version in use when she asked. Its reference
 * is the request, so the gate keeps its decisions under it and a retry never sends twice.
 */
function asRun(row: SendRequest): { run: Run; step: FlowStep } {
  const run = {
    id: row.id,
    accountId: row.accountId,
    flowId: row.templateId,
    subjectKind: 'contact',
    subjectId: row.personId,
    state: 'running',
    position: 0,
    ref: `send:${row.id}`,
    data: row.data,
    startedAt: row.createdAt,
    nextAt: null,
    waitEvent: null,
    endedAt: null,
  } as Run;
  const step = {
    id: row.id,
    accountId: row.accountId,
    flowId: row.templateId,
    position: 0,
    kind: 'send',
    settings: {
      channel: 'email',
      transactional: true,
      subject: '',
      template: row.templateId,
      templateVersion: row.version,
    },
  } as FlowStep;
  return { run, step };
}

/**
 * Keep what came of a try: sent, held (tried again while the day lasts), or skipped for good. A hold
 * whose next try would fall past that day ends it, saying so, with what held it (C-142).
 */
export function keep(row: SendRequest, outcome: Outcome, now: Date) {
  keepTry(row, outcome, now);
  if (row.status === 'held' && !row.nextAt) {
    Object.assign(row, { status: 'skipped', reason: DAY_PASSED });
  }
}

function keepTry(row: SendRequest, outcome: Outcome, now: Date) {
  const said = (status: SendRequest['status'], reason: string, detail?: Record<string, string>) =>
    Object.assign(row, { status, reason, detail: detail ?? {} });
  const retry = (at: Date) => (at.getTime() - row.createdAt.getTime() < SAME_FOR_MS ? at : null);
  if (outcome.do === 'next' && outcome.result === 'done') {
    Object.assign(row, {
      status: 'sent',
      reason: null,
      detail: null,
      nextAt: null,
      sentAt: now,
      messageId: outcome.detail?.message ?? null,
    });
  } else if (outcome.do === 'wait') {
    // The gate holds it to a time (the balance, a daily limit): it goes then, if the day lasts.
    said('held', 'gateHeld', outcome.why ? { why: outcome.why } : {});
    row.nextAt = retry(outcome.until ?? new Date(now.getTime() + RETRY_MS));
  } else if (outcome.do === 'hold') {
    said('held', outcome.reason, outcome.detail);
    row.nextAt = retry(new Date(now.getTime() + RETRY_MS));
  } else {
    said('skipped', outcome.reason, outcome.detail);
    row.nextAt = null;
  }
}

/** Send one, as the product: what the step decides is kept on the request. */
async function sendRequest(ctx: Ctx, row: SendRequest, now: Date) {
  const template = await ctx.em.findOne(TemplateEntity, {
    id: row.templateId,
    accountId: row.accountId,
  });
  if (!template) {
    keep(row, { do: 'next', result: 'skipped', reason: 'noTemplate' }, now);
    return;
  }
  const acting = productContext(ctx, row, template);
  const { run, step } = asRun(row);
  try {
    keep(row, await sendStep({ ctx: acting, accountId: row.accountId, run, step, now }), now);
  } catch (error) {
    // Nobody signed in for it, where a package asks for one: said, as a flow's step says it.
    if (!(error instanceof AppError) || error.status !== 401) throw error;
    keep(row, { do: 'next', result: 'skipped', reason: 'noAccess' }, now);
  }
}

/**
 * Queue what her product asked for and is due, oldest first, one job for each (C-142): a job is one
 * transaction, so a failure undoes only its own email's record, and its next try sends with the same
 * key. Taken with `take_pending`, every minute, as the worker's own job (C-137: a request can't act
 * with the product's authority, so the route only keeps it), up to as many for each key as a key may
 * ask in a minute. A job already waiting for a request is not queued twice.
 */
export async function sendDue(ctx: Ctx, now = new Date()) {
  // First, what waited a day without going ends, saying so: it is tried no more (C-142).
  await ctx.em.execute(
    `update "flows_send_request" set "status" = 'skipped', "reason" = ?, "next_at" = null
     where "status" in ('queued', 'held') and "created_at" <= ?`,
    [DAY_PASSED, new Date(now.getTime() - SAME_FOR_MS)],
  );
  const due = await ctx.em.execute<{ id: string }[]>(
    `select "id" from (
       select "id", row_number() over (partition by "source_id" order by "next_at", "id") as "n"
       from "flows_send_request" where "status" in ('queued', 'held') and "next_at" <= ?) as "due"
     where "n" <= ?`,
    [now, SEND_PER_MINUTE],
  );
  for (const { id } of due) await enqueue(ctx, SEND_ONE_JOB, { send: id }, { key: `send:${id}` });
}

/** Send one request, if it is still due: what its step decides is kept on it, in its own job. */
export async function sendOne(ctx: Ctx, id: string, now = new Date()) {
  // Held while it is sent, so a job queued twice for it waits, then finds it done.
  await ctx.em.execute(`select 1 from "flows_send_request" where "id" = ? for update`, [id]);
  const row = await ctx.em.findOne(SendRequestEntity, { id });
  if (!row || !DUE.includes(row.status) || !row.nextAt || row.nextAt > now) return;
  await sendRequest(ctx, row, now);
  await ctx.em.flush();
}

/** The worker's job that sends one request, queued by `sendDue`, as the system. */
export const SEND_ONE_JOB = 'flows.send_one';
export const sendOneJob: JobDef = {
  name: SEND_ONE_JOB,
  run: async (payload, ctx) => sendOne(ctx, z.object({ send: z.uuid() }).parse(payload).send),
};

/** What her product asked for is kept 30 days, then deleted. */
export async function forgetOldSends(ctx: Ctx, now = new Date()) {
  const before = new Date(now.getTime() - KEPT_DAYS * DAY);
  return ctx.em.nativeDelete(SendRequestEntity, { createdAt: { $lt: before } });
}

/** Every day at 03:17 UTC, as the system. */
export const FORGET_SENDS_JOB = 'flows.forget_sends';
export const forgetSendsJob: JobDef = {
  name: FORGET_SENDS_JOB,
  every: '17 3 * * *',
  run: async (_payload, ctx) => {
    await forgetOldSends(ctx);
  },
};
