import { uuidv7 } from '@buffcore/db';
import {
  type Ctx,
  type FlowRun,
  type FlowStopReason,
  runAsFlowSystem,
  useAction,
} from '@buffcore/server';
import type { Flow, Run } from './flow-entity.ts';
import { allowedOf, FLOW_KEYS, SEND_KEYS } from './flow-keys.ts';
import type { Wake } from './flow-queue.ts';
import { PendingEntity } from './pending-entity.ts';

/**
 * A flow her product starts (C-135) runs with the product's own authority, within the flow's stored
 * activation: BuffCore's seam for product-started flows (`runAsFlowSystem`, EXTENSIONS.md). Its runs
 * are the ones an event her product sent started, Reach's playbooks' among them; a run a member
 * starts (`flows.start`, an update) keeps acting as that member.
 */
export const systemRun = (run: Pick<Run, 'ref'>) =>
  /^(event|welcome|nudge|beta):/.test(run.ref ?? '');

/** Turn a flow on: a new activation, who turned it on (a member, else no one) and the keys it allows. */
export function activate(ctx: Ctx, flow: Flow, at = new Date()) {
  Object.assign(flow, {
    activationId: uuidv7(),
    activatedBy: ctx.actor?.kind === 'member' ? ctx.actor.id : null,
    activatedAt: at,
    allowedKeys: [...FLOW_KEYS],
  });
}

/** It was changed after it was last turned on: it asks to be turned on again (C-135). */
export const changedSinceOn = (flow: Flow) =>
  Boolean(flow.activatedAt && flow.editedAt && flow.editedAt > flow.activatedAt);

/**
 * Whether this is the worker's own job, queued by the system: the only one that may start a flow her
 * product owns. A request's job, or a member's, hands such a run on (`handOff`).
 */
export const systemJob = (ctx: Ctx) =>
  Boolean(ctx.job) && ctx.actor?.kind === 'system' && ctx.actor.accountId === undefined;

/** A run of a product-started flow woken where it can't act: the worker's own job wakes it. */
export async function handOff(ctx: Ctx, run: Run, wake: Wake) {
  ctx.em.create(PendingEntity, {
    accountId: run.accountId,
    kind: 'wake',
    personId: null,
    payload: { ...wake },
    createdAt: new Date(),
  });
}

const STEP = Symbol('flows.systemStep');

/**
 * What a step acts with in BuffCore's seam: the worker's own job, the run as the seam takes it, and
 * the member it answers to (who turned the flow on, or made the key; none kept, none).
 */
interface SystemStep {
  origin: Ctx;
  flowRun: FlowRun;
  memberId: string | null;
}

/** A copy of the worker's job acting as the system in one workspace, through the seam. */
function acting(origin: Ctx, accountId: string, step: SystemStep): Ctx {
  // Every own property, the hidden ones too: a job it queues keeps the job's owner (a spread loses it).
  const copy = Object.defineProperties({}, Object.getOwnPropertyDescriptors(origin)) as Ctx;
  // Its own checks (the gate, the ledger) read the workspace as the seam's handlers do: the run's.
  const actor = { kind: 'system' as const, accountId };
  return Object.assign(copy, { actor, [STEP]: step });
}

/**
 * The context a product-started run's steps act with: every call they make by key (`act`) goes through
 * BuffCore's seam, as the product, within the flow's activation. None when the flow has no activation.
 */
export function systemContext(origin: Ctx, flow: Flow, run: Run): Ctx | null {
  if (!flow.activationId) return null;
  return acting(origin, run.accountId, {
    origin,
    flowRun: flowRunOf(flow, run),
    memberId: flow.activatedBy ?? null,
  });
}

/**
 * The context one email her product asked for is sent with (C-137): the same seam, as the product,
 * where the key she made is what allows it (in place of a flow's activation) and the send its run.
 */
export function productContext(
  origin: Ctx,
  send: { id: string; accountId: string; sourceId: string; keyBy?: string | null },
  template: { id: string; name: string },
): Ctx {
  const flowRun: FlowRun = {
    accountId: send.accountId,
    flow: { id: template.id, name: template.name, runId: send.id, activationId: send.sourceId },
    allowed: [...SEND_KEYS],
    stepId: 'send',
  };
  return acting(origin, send.accountId, { origin, flowRun, memberId: send.keyBy ?? null });
}

const systemOf = (ctx: Ctx) => (ctx as Ctx & { [STEP]?: SystemStep })[STEP];

/** The member a step answers to: the one signed in, else the one who turned the flow on (none kept, none). */
export const memberOf = (ctx: Ctx): string | undefined =>
  ctx.actor?.kind === 'member' ? ctx.actor.id : (systemOf(ctx)?.memberId ?? undefined);

/** The run as BuffCore's seam takes it: the flow, the run, the activation, the step it is at. */
function flowRunOf(flow: Flow, run: Run): FlowRun {
  return {
    accountId: run.accountId,
    flow: {
      id: flow.id,
      name: flow.name,
      runId: run.id,
      activationId: flow.activationId as string,
    },
    allowed: allowedOf(flow.allowedKeys),
    stepId: `p${run.position}`,
  };
}

/** What a call by key answers: its answer, a package that isn't there or waits, or the seam's stop. */
export type Acted =
  | { done: unknown }
  | { missing: string }
  | { waiting: unknown }
  | { stopped: FlowStopReason };

/**
 * Ask another package by key. In a product-started run's step it goes through BuffCore's seam, as the
 * product (its audit names Reach); a stop (an action the activation doesn't allow, a rule that asks a
 * person first, a refusal) is said as `stopped`. Anywhere else it is `useAction`, as the caller.
 */
export async function act(
  ctx: Ctx,
  key: string,
  input: Parameters<typeof useAction>[2],
): Promise<Acted> {
  const step = systemOf(ctx);
  if (!step) return useAction(ctx, key, input);
  const answer = await runAsFlowSystem(step.origin, step.flowRun, key, input);
  const stop = answer as { stopped?: FlowStopReason } | null;
  if (stop && typeof stop === 'object' && Object.keys(stop).length === 1 && stop.stopped) {
    return { stopped: stop.stopped };
  }
  return { done: answer };
}
