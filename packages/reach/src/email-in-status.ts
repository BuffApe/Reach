import { type CheckResult, STATUS_WINDOW_MINUTES } from '@buffcore/contracts/ops';
import { EVENTS_SQL } from '@buffcore/modules/events';
import { serviceConfig, statusChecks } from '@buffcore/modules/ops';
import type { Ctx } from '@buffcore/server';
import { inboundLine } from './email-in-rule.ts';

/** The events BuffCore's inbound hook says: a mail it handed on, and a proved mail it refused. */
const RECEIVED = 'inbound_mail_received';
const REFUSED = 'inbound_mail_refused';

/** The inbound hook's last 15 minutes, and when it last heard anything at all. */
export async function heard(ctx: Ctx) {
  const since = new Date(Date.now() - STATUS_WINDOW_MINUTES * 60_000);
  // An aggregate with no `group by` always answers one row.
  const [row] = (await ctx.em.execute<
    { received: number; refused: number; last: Date | string | null }[]
  >(
    `select count(*) filter (where e.name = ? and e.at >= ?)::int as received,
            count(*) filter (where e.name = ? and e.at >= ?)::int as refused,
            max(e.at) as last
       from ${EVENTS_SQL.events} e
      where e.name in (?, ?)`,
    [RECEIVED, since, REFUSED, since, RECEIVED, REFUSED],
  )) as [{ received: number; refused: number; last: Date | string | null }];
  return {
    received: Number(row.received),
    refused: Number(row.refused),
    last: row.last ? new Date(row.last).toISOString() : null,
  };
}

/**
 * Email in on Operations › Status (C-131): what the inbound hook heard in BuffCore's 15 minutes,
 * judged once, here, by `inboundLine`. A mail refused for its signature never reaches the hook and
 * isn't counted (anyone can send one); a quiet window is Unknown, and the line carries when the hook
 * last heard, so mail that stops arriving is seen. Off while no inbound service is on.
 */
export async function emailInLine(ctx: Ctx): Promise<CheckResult> {
  if (!(await serviceConfig(ctx, 'inbound'))) return { state: 'off' };
  const { received, refused, last } = await heard(ctx);
  const total = received + refused;
  const minutes = STATUS_WINDOW_MINUTES;
  const value =
    total === 0
      ? ctx.t('reach.status.emailIn.quiet', { minutes })
      : refused === 0
        ? ctx.t('reach.status.emailIn.heard', { total, minutes })
        : ctx.t('reach.status.emailIn.refused', { refused, total, minutes });
  return { state: inboundLine('on', { total, failed: refused }), value, lastSeenAt: last };
}

export const emailInStatus = statusChecks.add({
  'reach.email-in': { name: 'reach.status.emailIn', check: emailInLine },
});
