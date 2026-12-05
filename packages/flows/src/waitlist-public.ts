import { randomUUID } from 'node:crypto';
import { findAccount, lockLiveAccount } from '@buffcore/modules/identity';
import { type Ctx, notFound } from '@buffcore/server';
import { want } from './flow-step.ts';
import {
  type Waitlist,
  WaitlistEntity,
  type WaitlistEntry,
  WaitlistEntryEntity,
} from './waitlist-entity.ts';
import { oneLine, recordJoined } from './waitlist-joined.ts';
import { queueWaitlistMail } from './waitlist-mail.ts';
import { confirmInLine, INVITE_MS, signupReason } from './waitlist-rank.ts';
import {
  hash,
  inviteGood,
  lineOfWaitlist,
  linkOf,
  lockedList,
  lockList,
  newEntry,
  newMilestone,
  ownerContext,
  publicState,
  publicWords,
  setPositions,
  waitlistError,
} from './waitlist-store.ts';

const DAY = 86_400_000;

export async function listBySlug(ctx: Ctx, slug: string, lock = false) {
  const list = await ctx.em.findOne(WaitlistEntity, { slug, opened: true });
  if (!list) throw notFound();
  if (!lock) {
    if (!(await findAccount(ctx.em, list.accountId, { live: true }))) throw notFound();
    return list;
  }
  if (!(await lockLiveAccount(ctx.em, list.accountId))) throw notFound();
  await lockList(ctx, list.accountId);
  const fresh = await lockedList(ctx, list.accountId);
  if (!fresh) throw notFound();
  return fresh;
}

const byToken = (
  ctx: Ctx,
  list: Waitlist,
  field: 'confirmation' | 'referral' | 'receipt' | 'inviteToken',
  value: string,
) => ctx.em.findOne(WaitlistEntryEntity, { accountId: list.accountId, [field]: value });

function positionOf(ctx: Ctx, list: Waitlist, row: WaitlistEntry) {
  return row.position
    ? {
        place: row.position,
        friends: row.friends,
        moved: row.placesMoved,
        url: linkOf(ctx, list, 'ref', row.referral),
        firstName: row.firstName,
      }
    : null;
}

export async function readPublic(
  ctx: Ctx,
  list: Waitlist,
  keys: {
    key?: string | undefined;
    ref?: string | undefined;
    invite?: string | undefined;
    leave?: string | undefined;
    again?: '1' | undefined;
  },
) {
  const words = publicWords(ctx, list);
  const empty = { ...words, position: null };
  if (keys.invite) {
    const row = await byToken(ctx, list, 'inviteToken', keys.invite);
    if (!row) return { ...empty, state: 'expired' as const };
    const state = row.contactId
      ? 'accepted'
      : inviteGood(row, new Date(), INVITE_MS)
        ? 'invite'
        : 'expired';
    return { ...empty, state } as const;
  }
  const key = keys.leave ?? keys.key;
  if (key) {
    const row = await byToken(ctx, list, 'confirmation', key);
    if (!row) return { ...empty, state: 'expired' as const };
    if (keys.leave)
      return { ...empty, position: positionOf(ctx, list, row), state: 'leave' as const };
    return row.confirmedAt
      ? {
          ...words,
          position: positionOf(ctx, list, row),
          state: keys.again ? ('already' as const) : ('confirmed' as const),
        }
      : { ...empty, state: 'confirm' as const };
  }
  const state = await publicState(ctx, list);
  const referrer =
    state === 'open' && keys.ref ? await byToken(ctx, list, 'referral', keys.ref) : null;
  return { ...empty, state: referrer?.confirmedAt ? 'friend' : state } as const;
}

async function queueConfirmation(ctx: Ctx, row: WaitlistEntry) {
  row.mailPending = true;
  await queueWaitlistMail(
    { ...ctx, accountId: row.accountId },
    {
      account: row.accountId,
      id: row.id,
      kind: 'confirmation',
      version: row.mailVersion,
    },
  );
}

export async function signUp(
  ctx: Ctx,
  list: Waitlist,
  input: {
    email: string;
    firstName?: string | undefined;
    ref?: string | undefined;
    device?: string | undefined;
    company?: string | undefined;
  },
) {
  const { accountId } = list;
  const firstName = oneLine(input.firstName ?? '');
  const response = { receipt: randomUUID() };
  if (input.company?.trim()) return { ...response, state: 'sent' as const };
  const state = await publicState(ctx, list);
  if (state !== 'open') return { receipt: null, state };
  const email = input.email.toLowerCase();
  const existing = await ctx.em.findOne(WaitlistEntryEntity, { accountId, email });
  if (existing) {
    if (
      existing.confirmedAt &&
      !existing.mailPending &&
      Date.now() - (existing.mailedAt?.getTime() ?? 0) >= DAY
    ) {
      existing.mailVersion += 1;
      await queueConfirmation(ctx, existing);
    }
    // The emailed key proves ownership before a visitor sees a place or learns that the address joined.
    return { ...response, state: 'sent' as const };
  }
  const owner = await ownerContext(ctx, accountId);
  const known =
    owner && (await want<{ forgotten: boolean }>(owner, 'contacts.find', { query: { email } }));
  if (known && 'done' in known && known.done.forgotten)
    return { ...response, state: 'sent' as const };
  const device = input.device ? hash(`${accountId}:${input.device}`) : null;
  const since = new Date(Date.now() - 60_000);
  const recentCount = await ctx.em.count(WaitlistEntryEntity, {
    accountId,
    joinedAt: { $gte: since },
  });
  const deviceCount = device ? await ctx.em.count(WaitlistEntryEntity, { accountId, device }) : 0;
  const referrer = input.ref ? await byToken(ctx, list, 'referral', input.ref) : null;
  const row = newEntry(ctx, list, {
    email,
    firstName,
    device,
    reason: signupReason(email, deviceCount, recentCount),
    referrerId: referrer?.confirmedAt ? referrer.id : null,
  });
  await queueConfirmation(ctx, row);
  return { state: 'sent' as const, receipt: row.receipt };
}

async function confirm(
  ctx: Ctx,
  list: Waitlist,
  row: WaitlistEntry,
): Promise<'already' | 'closed' | 'full' | 'confirmed'> {
  if (row.confirmedAt) return 'already';
  const state = await publicState(ctx, list);
  if (state !== 'open') return state;
  const line = await lineOfWaitlist(ctx, list.accountId);
  const now = new Date();
  row.confirmedAt = now;
  row.mailPending = false;
  confirmInLine(line, row, row.referrerId ?? null, list.moveByFriends);
  setPositions(line);
  newMilestone(list, line.length, now);
  // A place exists only now: they are a person, and `waitlist_joined` starts what is on for it (C-136).
  await recordJoined(ctx, list, row);
  return 'confirmed';
}

async function accept(ctx: Ctx, row: WaitlistEntry): Promise<'accepted' | 'expired'> {
  if (row.contactId) return 'accepted';
  if (!inviteGood(row, new Date(), INVITE_MS)) return 'expired';
  const owner = await ownerContext(ctx, row.accountId);
  if (!owner) throw waitlistError('unavailable');
  const signup = await want<{ person: { id: string } }>(owner, 'contacts.upsert', {
    body: { email: row.email, origin: { source: 'signup', detail: 'waitlist' } },
  });
  if (!('done' in signup)) throw waitlistError('unavailable');
  row.contactId = signup.done.person.id;
  return 'accepted';
}

export async function removeEntry(ctx: Ctx, list: Waitlist, row: WaitlistEntry) {
  if (row.position) {
    const line = await lineOfWaitlist(ctx, list.accountId);
    setPositions(line.filter((one) => one.id !== row.id));
  }
  list.revision += 1;
  ctx.em.remove(row);
}

type VisitAction = 'confirm' | 'leave' | 'resend' | 'accept';

export async function changeVisit(ctx: Ctx, list: Waitlist, key: string, action: VisitAction) {
  const words = publicWords(ctx, list);
  const field =
    action === 'resend' ? 'receipt' : action === 'accept' ? 'inviteToken' : 'confirmation';
  const row = await byToken(ctx, list, field, key);
  const empty = { ...words, position: null };
  if (!row)
    return { ...empty, state: action === 'resend' ? ('sent' as const) : ('expired' as const) };
  if (action === 'leave') {
    await removeEntry(ctx, list, row);
    return { ...empty, state: 'left' as const };
  }
  if (action === 'accept') return { ...empty, state: await accept(ctx, row) };
  if (action === 'resend') {
    if (!row.confirmedAt && !row.mailPending && row.mailVersion === 1) {
      row.mailVersion += 1;
      await queueConfirmation(ctx, row);
    }
    return { ...empty, state: 'sent' as const };
  }
  const state = await confirm(ctx, list, row);
  return { ...empty, state, position: positionOf(ctx, list, row) };
}
