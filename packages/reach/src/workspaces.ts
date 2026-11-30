import {
  accountMembers,
  findAccount,
  findPeople,
  IDENTITY_SQL,
  OWNER,
} from '@buffcore/modules/identity';
import { useAction as askPackage, type Ctx, pageOf } from '@buffcore/server';
import { z } from 'zod';
import { STARTER_CREDIT_CENTS } from './balance-words.ts';
import { BalanceEntryEntity, SiteProfileEntity } from './entity.ts';
import { toEntry } from './ledger.ts';
import type { listWorkspaces, workspaceRow } from './workspaces-contract.ts';

type Row = z.infer<typeof workspaceRow>;

/** What `channels` says of each workspace (counts and times only): `channels.list_workspace_activity`. */
const activityAnswer = z.object({
  items: z.array(
    z.object({
      accountId: z.string(),
      lines: z.number().int(),
      lastSent: z.string().nullable(),
      lastReceived: z.string().nullable(),
    }),
  ),
});

/** Each workspace's lines and times from `channels`; none at all when `channels` isn't there. */
export async function activityOf(ctx: Ctx) {
  const answered = await askPackage(ctx, 'channels.list_workspace_activity');
  const items = 'done' in answered ? activityAnswer.parse(answered.done).items : [];
  return new Map(items.map((item) => [item.accountId, item]));
}

/** What each workspace holds: the sum of every entry. One with no ledger yet will start with its starter credit. */
export async function balancesOf(ctx: Ctx) {
  const rows = await ctx.em.execute<{ account_id: string; total: number }[]>(
    'select account_id, coalesce(sum(amount_cents), 0)::int as total from reach_balance_entry group by account_id',
  );
  return new Map(rows.map((row) => [row.account_id, Number(row.total)]));
}

/** The later of its last send and last receive; null when it has had neither. */
const activityAt = (row: Row) => {
  const times = [row.lastSent, row.lastReceived].flatMap((at) => (at ? [Date.parse(at)] : []));
  return times.length ? Math.max(...times) : null;
};

/**
 * The route's order, which the console shows as it comes: newest activity first, then the
 * workspaces with none, newest joined first. The ID settles a tie so a page never repeats a row.
 */
export function newestFirst(a: Row, b: Row): number {
  const x = activityAt(a);
  const y = activityAt(b);
  if (x !== null && y !== null && x !== y) return y - x;
  if ((x === null) !== (y === null)) return x === null ? 1 : -1;
  const joined = Date.parse(b.joinedAt) - Date.parse(a.joinedAt);
  return joined || (a.id < b.id ? 1 : -1);
}

/**
 * When an account was made. BuffCore's public account row has no created time, but an account's ID
 * is a UUIDv7, which holds the moment it was made in its first 48 bits. (A request asks BuffCore
 * for the time; this reads the same moment until it gives it.)
 */
export const madeAt = (id: string) =>
  new Date(Number.parseInt(id.replaceAll('-', '').slice(0, 12), 16));

/** The Owner of each workspace: its first Owner, as BuffCore lists the members. */
async function ownersOf(ctx: Ctx, ids: readonly string[]) {
  const ownerOf = new Map<string, string>();
  for (const id of ids) {
    const owner = (await accountMembers(ctx.em, id)).find((m) => m.role === OWNER);
    if (owner) ownerOf.set(id, owner.userId);
  }
  return ownerOf;
}

/** Each workspace's name (its business's, or "<owner>'s workspace") and its owner's name and email. */
export async function describeWorkspaces(ctx: Ctx, ids: readonly string[]) {
  const ownerOf = await ownersOf(ctx, ids);
  const people = new Map(
    (await findPeople(ctx.em, [...new Set(ownerOf.values())])).map((person) => [person.id, person]),
  );
  const profiles = await ctx.em.find(SiteProfileEntity, { accountId: { $in: [...ids] } });
  const names = new Map(profiles.map((profile) => [profile.accountId, profile.businessName]));
  return ids.map((id) => {
    const person = people.get(ownerOf.get(id) ?? '');
    const owner = { name: person?.name ?? '', email: person?.email ?? '' };
    const name = names.get(id) || ctx.t('reach.workspaces.unnamed', { owner: owner.name });
    return { id, name, owner };
  });
}

/**
 * Every workspace on Reach with its name and its owner's, in no order: what the sending health (C-130) lists, which
 * Support reads too, so it asks no other package (the activity is the Owner's).
 */
export async function namedWorkspaces(ctx: Ctx) {
  const live = await ctx.em.execute<{ id: string }[]>(
    `select id from ${IDENTITY_SQL.liveAccounts} as live`,
  );
  return describeWorkspaces(
    ctx,
    live.map((account) => account.id),
  );
}

/** Every workspace on Reach, as a row, in no order. */
export async function everyWorkspace(ctx: Ctx): Promise<Row[]> {
  const [named, activity, balances] = await Promise.all([
    namedWorkspaces(ctx),
    activityOf(ctx),
    balancesOf(ctx),
  ]);
  return named.map(({ id, name, owner }) => {
    const seen = activity.get(id);
    return {
      id,
      name,
      owner,
      lines: seen?.lines ?? 0,
      balanceCents: balances.get(id) ?? STARTER_CREDIT_CENTS,
      joinedAt: madeAt(id).toISOString(),
      ...(seen?.lastSent ? { lastSent: seen.lastSent } : {}),
      ...(seen?.lastReceived ? { lastReceived: seen.lastReceived } : {}),
    };
  });
}

const matches = (row: Row, q: string) =>
  row.name.toLowerCase().includes(q) || row.owner.email.toLowerCase().includes(q);

/**
 * The staff's list: every workspace in the route's order, searched, one page at a time. The cursor
 * is the place in the sorted list, so the order is the same on every page. The list is read whole
 * (a row for each workspace), which is fine for the first founders' hundreds.
 */
export async function pageOfWorkspaces(ctx: Ctx, query: z.infer<typeof listWorkspaces.query>) {
  const all = await everyWorkspace(ctx);
  const q = (query.q ?? '').toLowerCase();
  const found = all.filter((row) => matches(row, q)).sort(newestFirst);
  const start = Number(query.cursor) || 0;
  const rows = found.slice(start, start + query.limit + 1);
  const next = pageOf(rows, query.limit, () => String(start + query.limit));
  return { ...next, total: all.length, readAt: new Date().toISOString() };
}

/**
 * Every entry of one workspace's balance, newest first. A workspace nobody has looked at yet has no
 * ledger (it begins with the first look), so it shows the starter credit it will start with.
 */
export async function entriesOfWorkspace(ctx: Ctx, accountId: string) {
  const rows = await ctx.em.find(
    BalanceEntryEntity,
    { accountId, kind: { $in: ['credit', 'draw', 'reversal', 'free', 'refund'] } },
    { orderBy: { createdAt: 'desc', id: 'desc' } },
  );
  if (rows.length > 0) return rows.map(toEntry);
  return (await findAccount(ctx.em, accountId, { live: true }))
    ? [
        {
          id: 'starter',
          kind: 'credit' as const,
          what: 'starter' as const,
          cents: STARTER_CREDIT_CENTS,
          at: madeAt(accountId).toISOString(),
        },
      ]
    : [];
}
