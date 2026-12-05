import { createHash, randomUUID } from 'node:crypto';
import { accountMembers, lockLiveAccount, OWNER } from '@buffcore/modules/identity';
import { type Actor, AppError, type Ctx, forbidden } from '@buffcore/server';
import { want } from './flow-step.ts';
import {
  type Waitlist,
  WaitlistEntity,
  type WaitlistEntry,
  WaitlistEntryEntity,
} from './waitlist-entity.ts';
import { MILESTONES, WAITLIST_CAP } from './waitlist-rank.ts';

export const WAITLIST = 'waitlist';
export const waitlistOf = (ctx: Ctx, accountId: string) =>
  ctx.em.findOne(WaitlistEntity, { accountId });
export const hash = (value: string) => createHash('sha256').update(value).digest('hex');

export function publicWords(ctx: Ctx, list: Waitlist) {
  return {
    business: list.business,
    product: list.product,
    pitch: list.pitch,
    reward: list.reward,
    moveByFriends: list.moveByFriends,
    url: new URL(`/join/${list.slug}`, ctx.app.env.APE_APP_URL).href,
  };
}

export async function drafts(ctx: Ctx, accountId: string) {
  const found = await want<{ profile: { businessName: string; line: string } | null }>(
    ctx,
    'reach.get_site',
    {},
  );
  const profile = 'done' in found ? found.done.profile : null;
  const business = profile?.businessName || ctx.t('flows.playbook.yourBusiness');
  const stem = (profile?.businessName ?? WAITLIST)
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 55)
    .replace(/^-|-$/g, '');
  return {
    accountId,
    business,
    slug: `${stem || WAITLIST}-${accountId.replaceAll('-', '')}`,
    product: ctx.t('flows.waitlist.defaultProduct', { business }),
    pitch: profile?.line || ctx.t('flows.waitlist.defaultPitch'),
    reward: '',
    open: false,
    opened: false,
    moveByFriends: true,
    capAt250: false,
    milestones: {},
    revision: 0,
  };
}

export async function lockList(ctx: Ctx, accountId: string) {
  await ctx.em.execute('select pg_advisory_xact_lock(hashtextextended(?, 0))', [
    `waitlist:${accountId}`,
  ]);
}

export const lockedList = (ctx: Ctx, accountId: string) =>
  ctx.em.findOne(WaitlistEntity, { accountId }, { refresh: true });

export async function editList(ctx: Ctx, accountId: string) {
  if (!(await lockLiveAccount(ctx.em, accountId))) throw forbidden();
  await lockList(ctx, accountId);
  return (
    (await lockedList(ctx, accountId)) ??
    ctx.em.create(WaitlistEntity, await drafts(ctx, accountId))
  );
}

export function lineOfWaitlist(ctx: Ctx, accountId: string) {
  return ctx.em.find(
    WaitlistEntryEntity,
    { accountId, position: { $ne: null } },
    {
      orderBy: { position: 'asc', id: 'asc' },
    },
  );
}

export function activeLine<T extends WaitlistEntry>(line: T[]) {
  return line.filter((entry) => !entry.inviteBatch);
}

export const lineVersion = (entries: WaitlistEntry[]) =>
  hash(entries.map((entry) => entry.id).join(','));
export const setPositions = (line: WaitlistEntry[]) =>
  line.forEach((row, i) => {
    row.position = i + 1;
  });

export function milestoneOf(list: Waitlist) {
  const next = MILESTONES.find((n) => !list.milestones[n]) ?? null;
  const passed = MILESTONES.findLast((n) => Boolean(list.milestones[n]));
  return passed ? { passed, at: list.milestones[passed] as string, next } : null;
}

export function newMilestone(list: Waitlist, confirmed: number, now: Date) {
  if (MILESTONES.some((n) => n === confirmed) && !list.milestones[confirmed]) {
    list.milestones = { ...list.milestones, [confirmed]: now.toISOString() };
  }
}

export async function publicState(ctx: Ctx, list: Waitlist): Promise<'closed' | 'full' | 'open'> {
  if (!list.open) return 'closed';
  if (
    list.capAt250 &&
    (list.milestones[WAITLIST_CAP] ||
      (await ctx.em.count(WaitlistEntryEntity, {
        accountId: list.accountId,
        confirmedAt: { $ne: null },
      })) >= WAITLIST_CAP)
  )
    return 'full';
  return 'open';
}

export function linkOf(
  ctx: Ctx,
  list: Waitlist,
  key: 'key' | 'ref' | 'invite' | 'leave',
  value: string,
) {
  const url = new URL(publicWords(ctx, list).url);
  url.searchParams.set(key, value);
  return url.href;
}

export const inviteGood = (row: WaitlistEntry, now: Date, duration: number) =>
  Boolean(row.invitedAt && now.getTime() < row.invitedAt.getTime() + duration);

export type WaitlistOwnerContext = Ctx & { actor: Actor };

export async function ownerContext(
  ctx: Ctx,
  accountId: string,
): Promise<WaitlistOwnerContext | null> {
  const owner = (await accountMembers(ctx.em, accountId)).find((row) => row.role === OWNER);
  if (!owner) return null;
  const actor = { kind: 'member' as const, id: owner.userId, accountIds: [accountId] };
  // Reuse the request's language while the action runs as this workspace's owner.
  return { ...ctx, actor, accountId };
}

export const waitlistError = (suffix: string) =>
  new AppError({ code: 'conflict', status: 409, messageKey: `flows.waitlist.errors.${suffix}` });

export function newEntry(
  ctx: Ctx,
  list: Waitlist,
  data: Pick<WaitlistEntry, 'email' | 'firstName' | 'device' | 'reason' | 'referrerId'>,
) {
  list.revision += 1;
  return ctx.em.create(WaitlistEntryEntity, {
    ...data,
    accountId: list.accountId,
    locale: ctx.locale,
    joinedAt: new Date(),
    reward: list.reward,
    referral: randomUUID(),
    receipt: randomUUID(),
    confirmation: randomUUID(),
    confirmedAt: null,
    position: null,
    friends: 0,
    placesMoved: 0,
    mailVersion: 1,
    mailPending: true,
    mailedAt: null,
    inviteBatch: null,
    inviteToken: null,
    invitedAt: null,
    contactId: null,
    personId: null,
  });
}
