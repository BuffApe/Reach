import type { Ctx } from '@buffcore/server';

interface Row {
  account_id: string;
  day: string;
  sent: number;
  bounced: number;
  complained: number;
}

/**
 * Each workspace's sent emails by day since `from`: a message that went (sent, delivered, bounced or marked as
 * spam; one still queued hasn't gone), and which of those bounced or were marked as spam. Read whole, one row for each
 * workspace and day: this is for the first founders' hundreds.
 */
export async function sendingCounts(ctx: Ctx, from: Date, zone: string) {
  const rows = await ctx.em.execute<Row[]>(
    `select account_id, to_char(created_at at time zone ?, 'YYYY-MM-DD') as day,
            count(*)::int as sent,
            (count(*) filter (where status = 'bounced'))::int as bounced,
            (count(*) filter (where status = 'complained'))::int as complained
       from channels_message
      where direction = 'out' and channel = 'email' and status <> 'queued' and created_at >= ?
      group by account_id, day`,
    [zone, from],
  );
  return {
    items: rows.map((r) => ({
      accountId: r.account_id,
      day: r.day,
      sent: Number(r.sent),
      bounced: Number(r.bounced),
      complained: Number(r.complained),
    })),
  };
}
