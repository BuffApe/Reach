import { findPeople } from '@buffcore/modules/identity';
import type { Ctx } from '@buffcore/server';
import { DomainEntity, LineEntity } from './entity.ts';

/** The domain an address is on: what follows its last @. */
const domainOf = (address: string) => address.split('@').pop() ?? '';

const iso = (at: Date | string | null | undefined) => (at ? new Date(at).toISOString() : null);

interface CountRow {
  account_id: string;
  lines: number;
}

interface TimesRow {
  account_id: string;
  last_sent: Date | string | null;
  last_received: Date | string | null;
}

/**
 * For every workspace with an address or a message: its own addresses (email addresses on one of
 * its domains, so the shared one is left out, as Maya's Lines page leaves it out once her domain is
 * ready) and when it last sent and received. One row for each workspace, so it is read whole; this
 * is for the first founders' hundreds, and pages when there are thousands.
 */
export async function activityOfWorkspaces(ctx: Ctx) {
  const counts = await ctx.em.execute<CountRow[]>(
    `select l.account_id, count(*)::int as lines
       from channels_line l
      where l.kind = 'email'
        and exists (select 1 from channels_domain d
                     where d.account_id = l.account_id and d.name = split_part(l.address, '@', 2))
      group by l.account_id`,
  );
  const times = await ctx.em.execute<TimesRow[]>(
    `select account_id,
            max(created_at) filter (where direction = 'out') as last_sent,
            max(created_at) filter (where direction = 'in') as last_received
       from channels_message
      group by account_id`,
  );
  const byAccount = new Map<string, ReturnType<typeof blank>>();
  const row = (accountId: string) => {
    const found = byAccount.get(accountId) ?? blank(accountId);
    byAccount.set(accountId, found);
    return found;
  };
  for (const c of counts) row(c.account_id).lines = Number(c.lines);
  for (const t of times) {
    const one = row(t.account_id);
    one.lastSent = iso(t.last_sent);
    one.lastReceived = iso(t.last_received);
  }
  return { items: [...byAccount.values()] };
}

const blank = (accountId: string) => ({
  accountId,
  lines: 0,
  lastSent: null as string | null,
  lastReceived: null as string | null,
});

/**
 * One workspace's own addresses, oldest first, each with whose it is and whether its domain is
 * ready; the first domain still being checked and since when (its creation); and the shared address it sends from, the oldest
 * email address on none of its domains.
 */
export async function linesOfWorkspace(ctx: Ctx, accountId: string) {
  const domains = await ctx.em.find(DomainEntity, { accountId }, { orderBy: { createdAt: 'asc' } });
  const lines = await ctx.em.find(
    LineEntity,
    { accountId, kind: 'email' },
    { orderBy: { createdAt: 'asc', id: 'asc' } },
  );
  const people = await findPeople(
    ctx.em,
    lines.flatMap((l) => (l.personal && l.ownerId ? [l.ownerId] : [])),
  );
  const names = new Map(people.map((p) => [p.id, p.name]));
  const own = lines.flatMap((line) => {
    const domain = domains.find((d) => d.name === domainOf(line.address));
    if (!domain) return [];
    const who = line.personal && line.ownerId ? names.get(line.ownerId) : undefined;
    return [
      {
        id: line.id,
        address: line.address,
        owner: who ? { kind: 'member' as const, name: who } : { kind: 'team' as const },
        purpose: line.purpose,
        status: domain.status === 'ready' ? ('ready' as const) : ('waiting' as const),
      },
    ];
  });
  const shared = lines.find((l) => !domains.some((d) => d.name === domainOf(l.address)));
  const waiting = domains.find((d) => d.status !== 'ready');
  return {
    lines: own,
    waitingDomain: waiting?.name ?? null,
    waitingSince: iso(waiting?.createdAt),
    shared: shared?.address ?? null,
  };
}
