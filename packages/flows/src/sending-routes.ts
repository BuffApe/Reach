import { recordAudit } from '@buffcore/modules/audit';
import { findAccount } from '@buffcore/modules/identity';
import {
  useAction as askPackage,
  type Ctx,
  flushOrConflict,
  forbidden,
  handle,
  notFound,
} from '@buffcore/server';
import { pauseByReach, pauseOf, resume } from './pause.ts';
import { listSending, pauseWorkspaceSending, resumeWorkspaceSending } from './sending-contract.ts';
import { sendingOfWorkspaces } from './sending-read.ts';

/** The operator behind a console call, and the workspace it is about, which must be there. */
async function operatorAndWorkspace(ctx: Ctx, accountId: string) {
  if (!ctx.actor) throw forbidden();
  if (!(await findAccount(ctx.em, accountId, { live: true }))) throw notFound();
  return ctx.actor.id;
}

/**
 * One line of BuffCore's audit for a pause or a resume by Reach's staff (C-130): who, when and why. The words are
 * Reach's staff's own, so they live here and on the pause, never in what a workspace reads.
 */
const audit = (ctx: Ctx, what: 'paused' | 'resumed', accountId: string, detail: object) =>
  recordAudit(ctx, {
    action: `flows.sending.${what}`,
    objectType: 'flows_send_pause',
    objectId: accountId,
    result: 'ok',
    detail: { ...detail },
  });

/** The push to the workspace's owner when Reach's team pauses it: C-024's `paused` kind, asked of `conversations`. */
async function tellOwner(ctx: Ctx, accountId: string, since: Date): Promise<number> {
  const told = await askPackage(ctx, 'conversations.alert_paused_by_reach', {
    body: { accountId, ref: `reach-pause:${since.toISOString()}` },
  });
  const done = 'done' in told ? (told.done as { told?: number }) : null;
  return done?.told ?? 0;
}

/** Reach's console (C-130): what the gate held and who is paused, and Reach's own Pause and Resume. */
export const sendingRoutes = [
  handle(listSending, async ({ query }, ctx) => ({
    items: await sendingOfWorkspaces(ctx, new Date(query.from), query.zone),
  })),

  handle(pauseWorkspaceSending, async ({ params, body }, ctx) => {
    const operatorId = await operatorAndWorkspace(ctx, params.accountId);
    // What stood before, read first: the row is changed in place.
    const kept = await pauseOf(ctx, params.accountId);
    const before = kept?.pausedAt ? { since: kept.pausedAt, heldBy: kept.heldBy } : null;
    const now = new Date();
    await pauseByReach(ctx, params.accountId, { operatorId, reason: body.reason }, now);
    await audit(ctx, 'paused', params.accountId, {
      reason: body.reason,
      over: before?.heldBy ?? null,
    });
    await flushOrConflict(ctx.em);
    // Pausing again only changes the words; the owner is told once, when Reach's hold begins.
    if (before?.heldBy === 'reach') return { pausedAt: before.since.toISOString(), told: 0 };
    return {
      pausedAt: (before?.since ?? now).toISOString(),
      told: await tellOwner(ctx, params.accountId, now),
    };
  }),

  handle(resumeWorkspaceSending, async ({ params, body }, ctx) => {
    await operatorAndWorkspace(ctx, params.accountId);
    const was = await pauseOf(ctx, params.accountId);
    if (!was?.pausedAt) return { resumed: false };
    await audit(ctx, 'resumed', params.accountId, { reason: body.reason, heldBy: was.heldBy });
    await resume(ctx, params.accountId, new Date());
    await flushOrConflict(ctx.em);
    return { resumed: true };
  }),
];
