import { type Ctx, callerAccountId, forbidden, handle } from '@buffcore/server';
import { SENT } from './cost.ts';
import { may } from './rights.ts';
import { getStarterCheck, getWeeklyLimit, setWeeklyLimit } from './starter-contract.ts';
import { WEEK_MS } from './vocabulary.ts';
import { weeklyLimitOf, writeWeeklyLimit } from './weekly-limit.ts';

function account(ctx: Ctx): string {
  const id = callerAccountId(ctx);
  if (!id) throw forbidden();
  return id;
}

async function checkSummary(ctx: Ctx, accountId: string) {
  const [counts] = await ctx.em.execute<[{ checked: number; skipped: number; held: number }]>(
    `select count(distinct (message_ref, contact_id))::int as checked,
            count(distinct (message_ref, contact_id)) filter (where result = 'skip')::int as skipped,
            (select count(*)::int from flows_run_step step
              join flows_run run on run.id = step.run_id and run.account_id = step.account_id
             where step.account_id = ? and step.position = run.position and run.state = 'held'
               and step.kind = 'send' and step.reason = 'variableEmpty') as held
       from flows_gate_decision
      where account_id = ? and check_name = 'consent' and detail->>'channel' = 'email'`,
    [accountId, accountId],
  );
  return { ...counts, limit: await weeklyLimitOf(ctx, accountId) };
}

async function limitsOf(ctx: Ctx, accountId: string, limit: number) {
  const [row] = await ctx.em.execute<[{ n: number }]>(
    `select count(*)::int as n from (
       select contact_id from flows_gate_decision
        where account_id = ? and check_name = 'cost' and reason in (?, ?)
          and at > ? and detail->>'channel' = 'email'
        group by contact_id having count(*) >= ?
     ) as people`,
    [accountId, ...SENT, new Date(Date.now() - WEEK_MS), limit],
  );
  return { limit, atLimit: row.n };
}

export const starterRoutes = [
  handle(getStarterCheck, (_input, ctx) => checkSummary(ctx, account(ctx))),
  handle(getWeeklyLimit, async (_input, ctx) => {
    const accountId = account(ctx);
    return limitsOf(ctx, accountId, await weeklyLimitOf(ctx, accountId));
  }),
  handle(setWeeklyLimit, async ({ body }, ctx) => {
    const accountId = await may(ctx, 'flows.set_weekly_limit');
    await writeWeeklyLimit(ctx, accountId, body.limit);
    return limitsOf(ctx, accountId, body.limit);
  }),
];
