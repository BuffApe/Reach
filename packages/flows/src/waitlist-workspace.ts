import { randomUUID } from 'node:crypto';
import { accountMembers, OWNER } from '@buffcore/modules/identity';
import { type Ctx, forbidden } from '@buffcore/server';
import { frameFor } from './look-frame.ts';
import { isPaused } from './pause.ts';
import { type Waitlist, WaitlistEntity, WaitlistEntryEntity } from './waitlist-entity.ts';
import {
  inviteExpiry,
  queueWaitlistMail,
  waitlistLine,
  waitlistMailWords,
  waitlistQuote,
} from './waitlist-mail.ts';
import {
  activeLine,
  drafts,
  editList,
  lineOfWaitlist,
  lineVersion,
  milestoneOf,
  ownerContext,
  publicWords,
  waitlistError,
  waitlistOf,
} from './waitlist-store.ts';
import { welcomeOf, welcomeWords } from './waitlist-welcome.ts';

export async function requireWaitlistOwner(ctx: Ctx, accountId: string) {
  const { actor } = ctx;
  if (actor?.kind !== 'member') throw forbidden();
  const owner = (await accountMembers(ctx.em, accountId)).some(
    (row) => row.userId === actor.id && row.role === OWNER,
  );
  if (!owner) throw forbidden();
}

export async function waitlistSummary(ctx: Ctx, list: Waitlist) {
  const confirmed = await ctx.em.count(WaitlistEntryEntity, {
    accountId: list.accountId,
    confirmedAt: { $ne: null },
  });
  return { confirmed, milestone: milestoneOf(list) };
}

function promisesOf(entries: { reward: string }[], reward: string) {
  const promises = new Map<string, number>();
  for (const entry of entries) {
    if (entry.reward !== reward && entry.reward) {
      promises.set(entry.reward, (promises.get(entry.reward) ?? 0) + 1);
    }
  }
  return [...promises].map(([reward, count]) => ({ reward, count }));
}

export async function readWorkspaceWaitlist(ctx: Ctx, accountId: string) {
  const list =
    (await waitlistOf(ctx, accountId)) ??
    ctx.em.create(
      // A draft is rendered before anyone saves it. Never persist it on a read.
      WaitlistEntity,
      await drafts(ctx, accountId),
      { persist: false },
    );
  const rows = await ctx.em.find(
    WaitlistEntryEntity,
    { accountId },
    { orderBy: { position: 'asc', id: 'asc' } },
  );
  const confirmed = rows.filter(
    (row): row is typeof row & { position: number } => row.position != null,
  );
  const active = activeLine(confirmed);
  const flagged = { throwaway: 0, device: 0, burst: 0 };
  for (const row of confirmed) if (row.reason) flagged[row.reason] += 1;
  const sent = confirmed
    .filter((row): row is typeof row & { invitedAt: Date } => row.invitedAt != null)
    .sort((a, b) => b.invitedAt.getTime() - a.invitedAt.getTime());
  const latest = sent[0];
  const batch = latest ? sent.filter((row) => row.inviteBatch === latest.inviteBatch) : [];
  const firstInBatch = batch.at(-1)?.invitedAt;
  const owner = await ownerContext(ctx, accountId);
  const line = owner && (await waitlistLine(owner));
  const frame = line && owner ? await frameFor(owner, accountId, line.id) : undefined;
  const price = owner && (await waitlistQuote(owner, 1));
  return {
    ...publicWords(ctx, list),
    state: list.open ? ('on' as const) : list.opened ? ('off' as const) : ('ready' as const),
    capAt250: list.capAt250,
    confirmed: confirmed.length,
    pending: rows.length - confirmed.length,
    waiting: active.length,
    flagged,
    milestone: milestoneOf(list),
    top: active.slice(0, 5).map((row) => ({
      id: row.id,
      email: row.email,
      place: row.position,
      friends: row.friends,
      reason: row.reason ?? null,
    })),
    lineVersion: lineVersion(active),
    version: list.revision,
    promises: promisesOf(rows, list.reward),
    paused: await isPaused(ctx, accountId),
    balanceCents: price?.cost.balanceCents ?? null,
    confirmationsWaiting: rows.filter((row) => row.mailPending).length,
    line: line?.address ?? null,
    sendingInvites: confirmed.some((row) => row.inviteBatch && !row.invitedAt),
    lastInvite: firstInBatch
      ? { count: batch.length, until: inviteExpiry(firstInBatch).toISOString() }
      : null,
    confirmation: waitlistMailWords(ctx, list, 'confirmation', undefined, frame),
    invite: waitlistMailWords(ctx, list, 'invite', undefined, frame),
    // Welcome them when they join (C-136): its words before it is made, and how it stands once it is.
    welcome: await welcomeOf(ctx, accountId),
    welcomeEmail: welcomeWords(ctx),
  };
}

export async function updateWaitlist(
  ctx: Ctx,
  accountId: string,
  input: {
    open: boolean;
    moveByFriends: boolean;
    capAt250: boolean;
  },
) {
  const list = await editList(ctx, accountId);
  if (list.open && input.open) return;
  Object.assign(list, input, { opened: list.opened || input.open });
}

export async function rewardWaitlist(
  ctx: Ctx,
  accountId: string,
  reward: string,
  version?: number,
) {
  const list = await editList(ctx, accountId);
  const count = await ctx.em.count(WaitlistEntryEntity, { accountId, reward: list.reward });
  if (reward !== list.reward && count && version !== list.revision) {
    return { changed: false, count, version: list.revision };
  }
  list.reward = reward;
  list.revision += 1;
  return { changed: true, count, version: list.revision };
}

export async function letInWaitlist(ctx: Ctx, accountId: string, count: number, version: string) {
  const list = await editList(ctx, accountId);
  if (!list.open) throw waitlistError('closed');
  if (await isPaused(ctx, accountId)) throw waitlistError('paused');
  const owner = await ownerContext(ctx, accountId);
  const sender = owner && (await waitlistLine(owner));
  if (!owner || !sender) throw waitlistError('line');
  const line = await lineOfWaitlist(ctx, accountId);
  if (line.some((row) => row.inviteBatch && !row.invitedAt)) throw waitlistError('sending');
  const active = activeLine(line);
  if (active.length < count || lineVersion(active) !== version) throw waitlistError('lineChanged');
  const price = await waitlistQuote(owner, count);
  if (!price.cost.metered || price.step.result !== 'send') throw waitlistError('balance');
  const batch = randomUUID();
  for (const row of active.slice(0, count)) {
    Object.assign(row, { inviteBatch: batch, inviteToken: randomUUID() });
  }
  await queueWaitlistMail(ctx, {
    account: accountId,
    id: batch,
    kind: 'invite',
    version: 0,
    lineId: sender.id,
  });
}
