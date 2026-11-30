import { findPeople } from '@buffcore/modules/identity';
import { useAction as askPackage, type Ctx, notFound } from '@buffcore/server';
import { z } from 'zod';
import { supportOf } from './first-email.ts';
import type { listSending, sendingRow } from './sending-contract.ts';
import { SENDING_ZONE, windowOf } from './sending-window.ts';
import { namedWorkspaces } from './workspaces.ts';

type Row = z.infer<typeof sendingRow>;
type Pause = NonNullable<Row['pause']>;

const count = z.number().int().nonnegative();

/** What `channels` counted: each workspace's emails sent, bounced and marked as spam, by day. */
const counted = z.object({
  items: z.array(
    z.object({
      accountId: z.string(),
      day: z.string(),
      sent: count,
      bounced: count,
      complained: count,
    }),
  ),
});

/** What `flows` knows: what the gate held, whether sending is paused, and what waits. */
const flowsSaid = z.object({
  items: z.array(
    z.object({
      accountId: z.string(),
      held: z.object({ consent: count, fatigue: count, spam: count, cost: count }),
      days: z.array(z.object({ day: z.string(), held: count })),
      pause: z
        .object({
          heldBy: z.enum(['rule', 'reach']),
          since: z.string(),
          operatorId: z.string().nullable(),
          staffReason: z.string().nullable(),
          rule: z.object({ sent: count, bounced: count, complained: count }).nullable(),
        })
        .nullable(),
      waiting: z.object({ updates: count, people: count, at: z.string() }).nullable(),
    }),
  ),
});

type Counted = z.infer<typeof counted>['items'][number];
type FlowsSaid = z.infer<typeof flowsSaid>['items'][number];

/**
 * C-016's levels, which are Amazon SES's review levels: more than 5 in 100 bounced or 1 in 1,000 marked as spam. The
 * rule that pauses a workspace keeps the same numbers (`flows_send_pause`); a test keeps these equal to the app's.
 */
export const LEVELS = { bounced: { n: 5, per: 100 }, complained: { n: 1, per: 1000 } } as const;

/** One workspace's pause as the page says it: Reach's staff, by name, or the rule, on the count that crossed. */
function pauseOf(said: NonNullable<FlowsSaid['pause']>, operator: string): Pause {
  if (said.heldBy === 'reach') {
    return { by: 'staff', who: operator, at: said.since, reason: said.staffReason ?? '' };
  }
  const r = said.rule ?? { sent: 0, bounced: 0, complained: 0 };
  // The count that is the larger share of its own level is the one that paused it.
  const share = (n: number, level: { n: number; per: number }) =>
    n / r.sent / (level.n / level.per);
  const on =
    r.sent > 0 && share(r.complained, LEVELS.complained) > share(r.bounced, LEVELS.bounced)
      ? 'complained'
      : 'bounced';
  return { by: 'rule', on, at: said.since, n: r[on], sent: r.sent };
}

/** Ask a package by key, and read what it said; nothing when it isn't there or says something else. */
async function asked<T>(
  ctx: Ctx,
  key: string,
  query: object,
  shape: z.ZodType<T>,
): Promise<T | null> {
  const answer = await askPackage(ctx, key, { query });
  if (!('done' in answer)) return null;
  const read = shape.safeParse(answer.done);
  return read.success ? read.data : null;
}

/**
 * The console's sending health (C-130): what `channels` counted joined to what `flows` held, paused and waits for,
 * with each workspace's name and its owner's, over the last 7 days in one named zone. A workspace is listed when it
 * sent, was held or is paused; `accountId` asks for one workspace, listed or not. Counts and times only.
 */
export async function sendingOf(
  ctx: Ctx,
  query: z.infer<typeof listSending.query>,
  now = new Date(),
) {
  const window = windowOf(now);
  const ask = { from: window.from.toISOString(), zone: SENDING_ZONE };
  const [sent, flows] = await Promise.all([
    asked(ctx, 'channels.list_sending_counts', ask, counted),
    asked(ctx, 'flows.list_sending', ask, flowsSaid),
  ]);
  const byId = <T extends { accountId: string }>(items: readonly T[] | undefined) => {
    const map = new Map<string, T[]>();
    for (const item of items ?? [])
      map.set(item.accountId, [...(map.get(item.accountId) ?? []), item]);
    return map;
  };
  const days = byId<Counted>(sent?.items);
  const held = new Map((flows?.items ?? []).map((one) => [one.accountId, one]));

  const workspaces = (await namedWorkspaces(ctx)).filter(
    (one) => !query.accountId || one.id === query.accountId,
  );
  if (query.accountId && workspaces.length === 0) throw notFound();
  const operators = new Map(
    (
      await findPeople(
        ctx.em,
        [...held.values()].flatMap((one) => (one.pause?.operatorId ? [one.pause.operatorId] : [])),
      )
    ).map((person) => [person.id, person.name]),
  );

  const rows: Row[] = [];
  for (const one of workspaces) {
    const counts = days.get(one.id) ?? [];
    const said = held.get(one.id);
    const total = (pick: (c: Counted) => number) => counts.reduce((n, c) => n + pick(c), 0);
    const sentTotal = total((c) => c.sent);
    const heldTotal = said ? Object.values(said.held).reduce((n, h) => n + h, 0) : 0;
    if (!query.accountId && sentTotal === 0 && heldTotal === 0 && !said?.pause) continue;
    rows.push({
      workspaceId: one.id,
      workspace: one.name,
      owner: one.owner.name,
      sent: sentTotal,
      bounced: total((c) => c.bounced),
      complained: total((c) => c.complained),
      held: said?.held ?? { consent: 0, fatigue: 0, spam: 0, cost: 0 },
      days: window.days.map((day) => {
        const c = counts.find((x) => x.day === day);
        return {
          day,
          sent: c?.sent ?? 0,
          held: said?.days.find((x) => x.day === day)?.held ?? 0,
          bounced: c?.bounced ?? 0,
          complained: c?.complained ?? 0,
        };
      }),
      ...(said?.pause
        ? { pause: pauseOf(said.pause, operators.get(said.pause.operatorId ?? '') ?? '') }
        : {}),
      ...(said?.waiting ? { due: said.waiting } : {}),
    });
  }
  return {
    rows,
    range: { from: window.from.toISOString(), to: window.to.toISOString() },
    timeZone: SENDING_ZONE,
    supportEmail: supportOf(ctx),
    readAt: now.toISOString(),
  };
}

/** Pause or resume a workspace's sending as Reach's team: `flows` holds the pause, so it is asked by key. */
export async function askFlows<T>(
  ctx: Ctx,
  key: 'flows.pause_workspace_sending' | 'flows.resume_workspace_sending',
  accountId: string,
  reason: string,
  shape: z.ZodType<T>,
): Promise<T> {
  const answer = await askPackage(ctx, key, { params: { accountId }, body: { reason } });
  const read = 'done' in answer ? shape.safeParse(answer.done) : null;
  if (!read?.success) throw notFound();
  return read.data;
}
