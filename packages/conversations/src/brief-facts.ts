import type { Ctx } from '@buffcore/server';
import type { Caller } from './roles.ts';

/** The caller's last reply or private note, for deciding whether a mention still needs them. */
export async function lastWordsOf(ctx: Ctx, caller: Caller, ids: readonly string[]) {
  if (!ids.length) return new Map<string, number>();
  const within = ids.map(() => '?').join(', ');
  const rows = await ctx.em.execute<{ thread_id: string; at: Date }[]>(
    `select thread_id, max(at) as at
       from (
         select thread_id, at from conversations_item
          where account_id = ? and author_id = ? and direction = 'out' and thread_id in (${within})
         union all
         select thread_id, created_at from conversations_note
          where account_id = ? and author_id = ? and thread_id in (${within})
       ) words group by thread_id`,
    [caller.accountId, caller.userId, ...ids, caller.accountId, caller.userId, ...ids],
  );
  return new Map(rows.map(({ thread_id, at }) => [thread_id, new Date(at).getTime()]));
}

/** Has mail come in, and how many answers each teammate sent since the start of the brief. */
export async function workspaceBrief(ctx: Ctx, accountId: string, from: string) {
  const [[inbox], answers] = await Promise.all([
    ctx.em.execute<{ received: boolean }[]>(
      `select exists (select 1 from conversations_item
                       where account_id = ? and kind = 'message' and direction = 'in') as received`,
      [accountId],
    ),
    ctx.em.execute<{ author_id: string; count: string }[]>(
      `select sent.author_id, count(*) as count from conversations_item sent
        where sent.account_id = ? and sent.kind = 'message' and sent.direction = 'out'
          and sent.author_id is not null and sent.at >= ?::timestamptz
          and coalesce(sent.mail ->> 'forwarded', 'false') <> 'true'
          and exists (select 1 from conversations_item received
                       where received.thread_id = sent.thread_id and received.kind = 'message'
                         and received.direction = 'in' and received.at <= sent.at)
        group by sent.author_id`,
      [accountId, from],
    ),
  ]);
  return {
    receivedMail: inbox?.received === true,
    answered: answers.map(({ author_id, count }) => ({
      memberId: author_id,
      count: Number(count),
    })),
  };
}
