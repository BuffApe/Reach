import { notify } from '@buffcore/modules/notifications';
import type { Ctx } from '@buffcore/server';
import type { z } from 'zod';
import type {
  alert,
  alertPausedByReach as alertPausedByReachRoute,
  setAlertSettings,
} from './alert-contract.ts';
import { AlertPreferenceEntity } from './alert-entity.ts';
import type { AlertData } from './alert-kinds.ts';
import { ALERT_KINDS, ALL_ALERTS, type AlertKind, kindKey } from './alert-vocabulary.ts';
import { type Caller, membersOf } from './roles.ts';
import { saveNew } from './threads.ts';

/** What each member chose: the kinds they turned off, and whether they turned every alert off. */
export async function settingsOf(ctx: Ctx, { accountId, userId }: Caller) {
  const rows = await ctx.em.find(AlertPreferenceEntity, { accountId, memberId: userId });
  const off = new Set(rows.filter((row) => !row.on).map((row) => row.kind));
  return {
    kinds: ALERT_KINDS.map((id) => ({ id, on: !off.has(id) })),
    none: off.has(ALL_ALERTS),
  };
}

/**
 * Change the caller's own choices, and only what was sent. A member never reaches another's: the
 * rows are the caller's by construction.
 */
export async function saveSettings(
  ctx: Ctx,
  caller: Caller,
  body: z.infer<typeof setAlertSettings.body>,
) {
  const { accountId, userId: memberId } = caller;
  const rows = await ctx.em.find(AlertPreferenceEntity, { accountId, memberId });
  const added: object[] = [];
  const set = (kind: (typeof rows)[number]['kind'], on: boolean) => {
    const row = rows.find((one) => one.kind === kind);
    if (row) row.on = on;
    else added.push(ctx.em.create(AlertPreferenceEntity, { accountId, memberId, kind, on }));
  };
  if (body.none !== undefined) set(ALL_ALERTS, !body.none);
  for (const { id, on } of body.kinds ?? []) set(id, on);
  // Two saves at once from one member: the unique row lets the first in, and the other is told.
  await saveNew(ctx, added, 'conversations.errors.again');
  await ctx.em.flush();
  return settingsOf(ctx, caller);
}

/**
 * Buzz members' phones: each one who is a member of this workspace and has not turned this kind (or
 * every alert) off gets a push that says only that something needs them. Their quiet hours and their
 * devices are BuffCore's: a push in quiet hours waits until they end, and one with no device goes
 * nowhere. Answers how many it was sent to.
 */
export async function alertMembers(
  ctx: Ctx,
  accountId: string,
  kind: AlertKind,
  memberIds: readonly string[],
  data: AlertData = {},
) {
  const members = new Set((await membersOf(ctx, accountId)).map((one) => one.userId));
  const wanted = [...new Set(memberIds)].filter((id) => members.has(id));
  if (wanted.length === 0) return 0;
  const chosen = await ctx.em.find(AlertPreferenceEntity, {
    accountId,
    memberId: { $in: wanted },
    kind: { $in: [kind, ALL_ALERTS] },
  });
  const off = new Set(chosen.filter((row) => !row.on).map((row) => row.memberId));
  const to = wanted.filter((id) => !off.has(id));
  if (to.length === 0) return 0;
  await notify(
    ctx,
    kindKey(kind),
    to.map((id) => ({ kind: 'member', id })),
    data,
  );
  await ctx.em.flush();
  return to.length;
}

/** How long a reference is remembered, so a flow that tries again never buzzes twice. */
const REMEMBER_SECONDS = 7 * 24 * 60 * 60;

/**
 * `conversations.alert`: another package (a flow's alert step, a mention, a reminder, a sending pause)
 * says something needs the team. Owner and teammates are told, never a watcher, unless it names one
 * member. The reference makes it safe to ask twice.
 */
export async function alertTeam(ctx: Ctx, caller: Caller, body: z.infer<typeof alert.body>) {
  const key = `${ctx.app.keyPrefix}conversations:alert:${caller.accountId}:${body.ref}`;
  const first = await ctx.app.redis.set(key, '1', 'EX', REMEMBER_SECONDS, 'NX');
  if (first === null) return { ok: true as const, told: 0 };
  const to = body.memberId
    ? [body.memberId]
    : (await membersOf(ctx, caller.accountId))
        .filter((one) => one.role !== 'watcher')
        .map((one) => one.userId);
  const link = body.personId ? `/people/${body.personId}` : '/inbox';
  return {
    ok: true as const,
    told: await alertMembers(ctx, caller.accountId, body.kind, to, { link }),
  };
}

/**
 * `conversations.alert_paused_by_reach`: the workspace's owners are told that Reach's team paused its sending (C-130),
 * once for each reference. The push carries no name and no words of the staff's; a tap opens Home.
 */
export async function alertPausedByReach(
  ctx: Ctx,
  body: z.infer<typeof alertPausedByReachRoute.body>,
) {
  const key = `${ctx.app.keyPrefix}conversations:alert:${body.accountId}:${body.ref}`;
  const first = await ctx.app.redis.set(key, '1', 'EX', REMEMBER_SECONDS, 'NX');
  if (first === null) return { ok: true as const, told: 0 };
  const owners = (await membersOf(ctx, body.accountId))
    .filter((one) => one.role === 'owner')
    .map((one) => one.userId);
  return {
    ok: true as const,
    told: await alertMembers(ctx, body.accountId, 'paused', owners, { link: '/', by: 'reach' }),
  };
}
