import type { Ctx } from '@buffcore/server';
import type { z } from 'zod';
import { SendPauseEntity } from './results-entity.ts';
import type { sendingHolds } from './sending-contract.ts';

type Holds = z.infer<typeof sendingHolds>;

interface HeldRow {
  account_id: string;
  /** The checks whose holds Reach's staff see: the reasons the page names. */
  check_name: keyof Holds['held'];
  day: string;
  n: number;
}

interface WaitingRow {
  account_id: string;
  updates: number;
  people: number;
  at: Date | string;
}

const blank = (accountId: string): Holds => ({
  accountId,
  held: { consent: 0, fatigue: 0, spam: 0, cost: 0 },
  days: [],
  pause: null,
  waiting: null,
});

/**
 * What the gate held for each workspace since `from` (a send held or skipped, once for each message and person, by the
 * check that did), by day in `zone`; who has sending paused; and what waits. One row for each workspace with
 * something to say, read whole: this is for the first founders' hundreds.
 */
export async function sendingOfWorkspaces(ctx: Ctx, from: Date, zone: string): Promise<Holds[]> {
  const held = await ctx.em.execute<HeldRow[]>(
    `select account_id, check_name, to_char(at at time zone ?, 'YYYY-MM-DD') as day,
            count(distinct (message_ref, contact_id))::int as n
       from flows_gate_decision
      where at >= ? and result in ('hold', 'skip') and check_name in ('consent', 'fatigue', 'spam', 'cost')
      group by account_id, check_name, day`,
    [zone, from],
  );
  const waiting = await ctx.em.execute<WaitingRow[]>(
    `select account_id, count(distinct update_id)::int as updates, count(*)::int as people, min(scheduled_at) as at
       from flows_update_delivery
      where status in ('scheduled', 'retrying')
      group by account_id`,
  );
  const paused = await ctx.em.find(SendPauseEntity, { pausedAt: { $ne: null } });

  const byAccount = new Map<string, Holds>();
  const row = (accountId: string) => {
    const found = byAccount.get(accountId) ?? blank(accountId);
    byAccount.set(accountId, found);
    return found;
  };
  const days = new Map<string, Map<string, number>>();
  for (const r of held) {
    row(r.account_id).held[r.check_name] += Number(r.n);
    const perDay = days.get(r.account_id) ?? new Map<string, number>();
    perDay.set(r.day, (perDay.get(r.day) ?? 0) + Number(r.n));
    days.set(r.account_id, perDay);
  }
  for (const [accountId, perDay] of days) {
    row(accountId).days = [...perDay]
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([day, n]) => ({ day, held: n }));
  }
  for (const w of waiting) {
    row(w.account_id).waiting = {
      updates: Number(w.updates),
      people: Number(w.people),
      at: new Date(w.at).toISOString(),
    };
  }
  for (const p of paused) {
    row(p.accountId).pause = {
      heldBy: p.heldBy,
      since: (p.pausedAt as Date).toISOString(),
      operatorId: p.operatorId ?? null,
      staffReason: p.staffReason ?? null,
      rule: p.reason ?? null,
    };
  }
  return [...byAccount.values()];
}
