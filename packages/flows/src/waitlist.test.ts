// @vitest-environment node
import { randomUUID } from 'node:crypto';
import { createI18n } from '@buffcore/i18n';
import { accountMembers, findAccount, lockLiveAccount } from '@buffcore/modules/identity';
import { AppError, type Ctx, enqueue, useAction } from '@buffcore/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GateDecisionEntity } from './entity.ts';
import type { Line } from './flow-line.ts';
import { gateWaitlist } from './gate.ts';
import playbooks from './locales/playbook-en.ts';
import en from './locales/waitlist-en.ts';
import es from './locales/waitlist-es.json' with { type: 'json' };
import { listView } from './playbook-read.ts';
import { SendPauseEntity } from './results-entity.ts';
import { getWaitlist } from './waitlist-contract.ts';
import {
  type Waitlist,
  WaitlistEntity,
  type WaitlistEntry,
  WaitlistEntryEntity,
} from './waitlist-entity.ts';
import { recordJoined } from './waitlist-joined.ts';
import { waitlistLine, waitlistMailJob } from './waitlist-mail.ts';
import { changeVisit, listBySlug, readPublic, signUp } from './waitlist-public.ts';
import { INVITE_MS } from './waitlist-rank.ts';
import { waitlistRoutes } from './waitlist-routes.ts';
import {
  lineVersion,
  milestoneOf,
  newMilestone,
  type WaitlistOwnerContext,
} from './waitlist-store.ts';
import {
  letInWaitlist,
  readWorkspaceWaitlist,
  requireWaitlistOwner,
  rewardWaitlist,
  updateWaitlist,
} from './waitlist-workspace.ts';

vi.mock('@buffcore/modules/identity', async (original) => ({
  ...(await original<typeof import('@buffcore/modules/identity')>()),
  accountMembers: vi.fn(),
  findAccount: vi.fn(),
  lockLiveAccount: vi.fn(),
}));
vi.mock('@buffcore/server', async (original) => ({
  ...(await original<typeof import('@buffcore/server')>()),
  useAction: vi.fn(),
  enqueue: vi.fn(),
}));

const accountId = randomUUID();
const ownerId = randomUUID();
const lineId = randomUUID();
const batch = randomUUID();
const origin = 'https://app.example.test';
const i18n = createI18n({ catalogs: [{ en: { ...playbooks, ...en }, es }], locale: 'en' });
const actor = { kind: 'member', id: ownerId, accountIds: [accountId] } as const;
const missing = { missing: 'not_installed' } as const;

function entry(fields: Partial<WaitlistEntry> = {}): WaitlistEntry {
  return {
    id: randomUUID(),
    accountId,
    email: 'visitor@example.test',
    locale: 'en',
    joinedAt: new Date(),
    reward: 'Early access',
    device: null,
    reason: null,
    referrerId: null,
    referral: randomUUID(),
    receipt: randomUUID(),
    confirmation: randomUUID(),
    confirmedAt: null,
    position: null,
    friends: 0,
    placesMoved: 0,
    mailVersion: 1,
    mailPending: false,
    mailedAt: new Date(),
    inviteBatch: null,
    inviteToken: null,
    invitedAt: null,
    contactId: null,
    firstName: '',
    personId: null,
    ...fields,
  };
}

function fixture() {
  const list: Waitlist = {
    id: randomUUID(),
    accountId,
    slug: 'lumen',
    business: 'Lumen',
    product: 'Lumen for Teams',
    pitch: 'Notes for teams',
    reward: 'Early access',
    open: true,
    opened: true,
    moveByFriends: true,
    capAt250: false,
    milestones: {},
    revision: 0,
  };
  const rows: WaitlistEntry[] = [];
  const holds = new Map<string, unknown>();
  const line: Line & { personal?: boolean } = {
    id: lineId,
    kind: 'email',
    status: 'active',
    capabilities: 'both',
    address: 'hello@example.test',
  };
  const state = {
    listPresent: true,
    paused: false,
    balance: 200,
    ready: true,
    channels: true,
    domains: true,
    wallet: true,
    site: true,
    profile: null as { businessName: string; line: string } | null,
    forgotten: false,
    canLookUpContact: true,
    canCreateContact: true,
    canSettle: true,
    lines: [line],
    upserted: [] as unknown[],
    upsertError: null as Error | null,
    started: [] as unknown[],
    send: vi.fn(
      async (_body: unknown): ReturnType<typeof useAction> => ({
        done: { message: { id: 'email' } },
      }),
    ),
  };
  const em = {
    execute: vi.fn(),
    count: vi.fn(async (entity: unknown, where: { confirmedAt?: unknown }) => {
      if (entity === SendPauseEntity) return Number(state.paused);
      if (entity === WaitlistEntryEntity)
        return where.confirmedAt ? rows.filter((row) => row.confirmedAt).length : rows.length;
      return 0;
    }),
    findOne: vi.fn(async (entity: unknown, where: Record<string, unknown>) => {
      if (entity === WaitlistEntity) return state.listPresent ? list : null;
      if (entity === WaitlistEntryEntity)
        return (
          rows.find((row) =>
            Object.entries(where).every(
              ([key, value]) => row[key as keyof WaitlistEntry] === value,
            ),
          ) ?? null
        );
      if (entity === GateDecisionEntity) return holds.get(String(where.messageRef)) ?? null;
      return null;
    }),
    find: vi.fn(async (entity: unknown, where: Record<string, unknown>) => {
      if (entity !== WaitlistEntryEntity) return [];
      if (where.id)
        return rows.filter(
          (row) => row.id === where.id && row.mailPending && row.mailVersion === where.mailVersion,
        );
      if (where.inviteBatch)
        return rows.filter((row) => row.inviteBatch === where.inviteBatch && !row.invitedAt);
      return where.position ? rows.filter((row) => row.position) : rows;
    }),
    create: vi.fn((entity: unknown, values: Record<string, unknown>) => {
      if (entity === WaitlistEntryEntity) {
        const row = entry(values);
        rows.push(row);
        return row;
      }
      if (entity === GateDecisionEntity && values.reason === 'costHeld')
        holds.set(String(values.messageRef), values);
      return values;
    }),
    remove: vi.fn((row: WaitlistEntry) => rows.splice(rows.indexOf(row), 1)),
    flush: vi.fn(),
    transactional: vi.fn(
      async (run: (em: Ctx['em']) => unknown): Promise<unknown> => run(em as unknown as Ctx['em']),
    ),
  };
  const app = {
    env: { APE_APP_URL: origin },
    ctx: ({ locale }: { locale: string }) => ({ t: i18n.forLocale(locale) }),
  };
  const ctx = {
    app,
    em,
    actor,
    accountId,
    locale: 'en',
    t: i18n.forLocale('en'),
  } as unknown as WaitlistOwnerContext;
  vi.mocked(useAction).mockImplementation(async (_ctx, key, input) => {
    switch (key) {
      case 'channels.list_lines':
        return state.channels ? { done: { items: state.lines } } : missing;
      case 'channels.list_domains':
        return state.domains
          ? {
              done: {
                items: [{ name: 'example.test', status: state.ready ? 'ready' : 'pending' }],
              },
            }
          : missing;
      case 'channels.send':
        return state.send(input?.body);
      case 'contacts.find':
        return state.canLookUpContact ? { done: { forgotten: state.forgotten } } : missing;
      case 'contacts.upsert':
        if (state.upsertError) throw state.upsertError;
        state.upserted.push(input?.body);
        return state.canCreateContact
          ? { done: { person: { id: 'contact' }, created: true } }
          : missing;
      case 'contacts.record_start':
        state.started.push(input?.body);
        return { done: { kept: true } };
      case 'reach.get_site':
        return state.site ? { done: { profile: state.profile } } : missing;
      case 'reach.get_balance':
        return state.wallet ? { done: { balanceCents: state.balance, freeLeft: 0 } } : missing;
      case 'reach.reserve_balance':
        return state.balance
          ? {
              done: {
                status: 'reserved',
                reservationId: 'hold',
                heldCents: 1,
                balanceCents: state.balance,
              },
            }
          : { done: { status: 'short', balanceCents: 0, neededCents: 1 } };
      case 'reach.settle_balance':
        return state.canSettle
          ? {
              done: { drawnCents: 0, balanceCents: state.balance },
            }
          : missing;
      default:
        throw new Error(`No fixture for ${key}`);
    }
  });
  return { ctx, em, list, rows, line, state };
}

const run = (ctx: Ctx, row: WaitlistEntry, kind: 'confirmation' | 'invite' = 'confirmation') =>
  waitlistMailJob.run(
    {
      account: accountId,
      id: kind === 'invite' ? batch : row.id,
      kind,
      version: row.mailVersion,
      ...(kind === 'invite' ? { lineId } : {}),
    },
    ctx,
  );

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(lockLiveAccount).mockResolvedValue(true);
  vi.mocked(findAccount).mockResolvedValue({
    id: accountId,
    displayId: 'WORK-1',
    kind: 'workspace',
    timeZone: null,
    defaultLocale: 'en',
    deletedAt: null,
  });
  vi.mocked(accountMembers).mockResolvedValue([
    { userId: ownerId, role: 'owner', isPrimary: true },
  ]);
});

describe('waitlist visitors', () => {
  it('keeps previews read-only, requires the tap to confirm, and separates leave and referral links', async () => {
    const { ctx, list, rows } = fixture();
    const { receipt } = await signUp(ctx, list, { email: 'visitor@example.test' });
    const [row] = rows;
    if (!row) throw new Error('Missing first sign-up');
    const keys = { key: row.confirmation };
    expect(receipt).toBe(row.receipt);
    await expect(readPublic(ctx, list, keys)).resolves.toMatchObject({
      state: 'confirm',
      position: null,
    });
    await expect(readPublic(ctx, list, { leave: row.confirmation })).resolves.toMatchObject({
      state: 'leave',
      position: null,
    });
    await expect(readPublic(ctx, list, { ref: row.referral })).resolves.toMatchObject({
      state: 'open',
    });
    expect(row.confirmedAt).toBeNull();
    await expect(changeVisit(ctx, list, row.confirmation, 'confirm')).resolves.toMatchObject({
      state: 'confirmed',
      position: { place: 1 },
    });
    await expect(readPublic(ctx, list, keys)).resolves.toMatchObject({ state: 'confirmed' });
    await expect(readPublic(ctx, list, { ...keys, again: '1' })).resolves.toMatchObject({
      state: 'already',
      position: { place: 1 },
    });
    await expect(changeVisit(ctx, list, row.confirmation, 'confirm')).resolves.toMatchObject({
      state: 'already',
    });
    await expect(readPublic(ctx, list, { ref: row.referral })).resolves.toMatchObject({
      state: 'friend',
      position: null,
    });
    await expect(changeVisit(ctx, list, row.confirmation, 'leave')).resolves.toMatchObject({
      state: 'left',
      position: null,
    });
    await expect(readPublic(ctx, list, keys)).resolves.toMatchObject({
      state: 'expired',
      position: null,
    });
    await expect(changeVisit(ctx, list, row.receipt, 'resend')).resolves.toMatchObject({
      state: 'sent',
      position: null,
    });
    await expect(changeVisit(ctx, list, row.confirmation, 'confirm')).resolves.toMatchObject({
      state: 'expired',
      position: null,
    });
    expect(rows).toHaveLength(0);
  });

  it('makes a person and records waitlist_joined only on confirm, with who referred them by first name (C-136)', async () => {
    const { ctx, list, rows, state } = fixture();
    const ana = entry({ firstName: 'Ana', confirmedAt: new Date(), position: 1 });
    rows.push(ana);
    await signUp(ctx, list, {
      email: 'priya@example.test',
      firstName: '  Priya \n ',
      ref: ana.referral,
    });
    const priya = rows.find((row) => row.email === 'priya@example.test');
    if (!priya) throw new Error('Missing sign-up');
    // Her first name is kept on one line; nothing is recorded before she confirms.
    expect(priya.firstName).toBe('Priya');
    expect(state.started).toEqual([]);
    await changeVisit(ctx, list, priya.confirmation, 'confirm');
    expect(state.upserted).toContainEqual({
      email: 'priya@example.test',
      name: 'Priya',
      origin: { source: 'waitlist', detail: 'Lumen for Teams' },
    });
    expect(priya.personId).toBe('contact');
    expect(state.started).toEqual([
      {
        name: 'waitlist_joined',
        origin: 'waitlist',
        source: list.id,
        ref: `waitlist:${priya.id}`,
        personId: 'contact',
        created: true,
        properties: { position: priya.position, waitlist: 'Lumen for Teams', referred_by: 'Ana' },
      },
    ]);
    // Confirming again records nothing more.
    await changeVisit(ctx, list, priya.confirmation, 'confirm');
    expect(state.started).toHaveLength(1);
  });

  it('keeps her place when People can’t add her, and records nothing', async () => {
    const { ctx, list, rows, state } = fixture();
    state.canCreateContact = false;
    await signUp(ctx, list, { email: 'visitor@example.test' });
    const [row] = rows;
    if (!row) throw new Error('Missing sign-up');
    await expect(changeVisit(ctx, list, row.confirmation, 'confirm')).resolves.toMatchObject({
      state: 'confirmed',
    });
    expect(row.personId).toBeNull();
    expect(state.started).toEqual([]);
  });

  it('keeps the place of an address People refuses, and never hides an unexpected failure', async () => {
    const { ctx, list, rows, state } = fixture();
    // A referrer who gave no first name is not named.
    const quiet = entry({ confirmedAt: new Date(), position: 1 });
    rows.push(quiet);
    await signUp(ctx, list, { email: 'forgotten@example.test', ref: quiet.referral });
    const forgotten = rows.find((row) => row.email === 'forgotten@example.test');
    if (!forgotten) throw new Error('Missing sign-up');
    state.upsertError = new AppError('conflict');
    await expect(changeVisit(ctx, list, forgotten.confirmation, 'confirm')).resolves.toMatchObject({
      state: 'confirmed',
    });
    expect(state.started).toEqual([]);
    state.upsertError = null;
    const again = entry({ confirmedAt: new Date(), position: 2, referrerId: quiet.id });
    rows.push(again);
    await recordJoined(ctx, list, again);
    expect(state.started.at(-1)).toMatchObject({
      properties: { position: 2, waitlist: 'Lumen for Teams' },
    });
    expect((state.started.at(-1) as { properties: object }).properties).not.toHaveProperty(
      'referred_by',
    );
    state.upsertError = new Error('database gone');
    await expect(recordJoined(ctx, list, again)).rejects.toThrow('database gone');
  });

  it('keeps her place and records nothing in a workspace with no owner', async () => {
    const { ctx, list, rows, state } = fixture();
    vi.mocked(accountMembers).mockResolvedValue([]);
    await signUp(ctx, list, { email: 'visitor@example.test' });
    const [row] = rows;
    if (!row) throw new Error('Missing sign-up');
    await expect(changeVisit(ctx, list, row.confirmation, 'confirm')).resolves.toMatchObject({
      state: 'confirmed',
    });
    expect(state.upserted).toEqual([]);
    expect(state.started).toEqual([]);
  });

  it('refuses both new names and unconfirmed links when closed or full, and retains existing places', async () => {
    const { ctx, list, rows, em } = fixture();
    const pending = entry();
    rows.push(pending);
    for (const expected of ['closed', 'full'] as const) {
      list.open = expected !== 'closed';
      list.capAt250 = true;
      em.count.mockResolvedValueOnce(250).mockResolvedValueOnce(250).mockResolvedValueOnce(250);
      await expect(readPublic(ctx, list, { ref: randomUUID() })).resolves.toMatchObject({
        state: expected,
      });
      await expect(signUp(ctx, list, { email: 'new@example.test' })).resolves.toEqual({
        receipt: null,
        state: expected,
      });
      await expect(changeVisit(ctx, list, pending.confirmation, 'confirm')).resolves.toMatchObject({
        state: expected,
      });
      em.count.mockReset().mockResolvedValue(0);
      expect(pending.confirmedAt).toBeNull();
    }
    const ranked = entry({ position: 1, confirmedAt: new Date() });
    rows.push(ranked);
    newMilestone(list, 250, new Date('2026-11-28T10:00:00Z'));
    newMilestone(list, 250, new Date('2026-12-01T10:00:00Z'));
    expect(milestoneOf(list)).toMatchObject({ passed: 250, at: '2026-11-28T10:00:00.000Z' });
    await expect(readPublic(ctx, list, {})).resolves.toMatchObject({ state: 'full' });
    await expect(readPublic(ctx, list, { key: ranked.confirmation })).resolves.toMatchObject({
      state: 'confirmed',
      position: { place: 1 },
    });
  });

  it('resends a returning visitor’s link after a day, and leaves forgotten addresses and bots out', async () => {
    const { ctx, list, rows, state } = fixture();
    const publishedAt = new Date(Date.now() - 86_400_001);
    const row = entry({ confirmedAt: publishedAt, position: 1, mailedAt: publishedAt });
    rows.push(row);
    await signUp(ctx, list, { email: row.email.toUpperCase() });
    expect(enqueue).toHaveBeenCalledWith(
      expect.anything(),
      'flows.waitlist_mail',
      expect.objectContaining({
        kind: 'confirmation',
        id: row.id,
        version: 2,
      }),
      expect.anything(),
    );
    await signUp(ctx, list, { email: row.email });
    expect(enqueue).toHaveBeenCalledTimes(1);
    state.forgotten = true;
    await signUp(ctx, list, { email: 'forgotten@example.test' });
    await signUp(ctx, list, { email: 'bot@example.test', company: 'Bot' });
    expect(rows).toEqual([row]);
    expect(enqueue).toHaveBeenCalledTimes(1);
  });

  it('keeps a new referral when People cannot answer and uses the last confirmation email for cooldown', async () => {
    const { ctx, list, rows, state } = fixture();
    const referrer = entry({ confirmedAt: new Date(), position: 1 });
    rows.push(referrer);
    await signUp(ctx, list, { email: referrer.email });
    expect(enqueue).not.toHaveBeenCalled();
    state.canLookUpContact = false;
    const { receipt } = await signUp(ctx, list, {
      email: 'friend@example.test',
      ref: referrer.referral,
      device: randomUUID(),
    });
    expect(rows.find((row) => row.receipt === receipt)).toMatchObject({ referrerId: referrer.id });
    expect(enqueue).toHaveBeenCalledTimes(1);
    vi.mocked(accountMembers).mockResolvedValueOnce([]);
    await signUp(ctx, list, { email: 'wait@example.test' });
    expect(rows).toHaveLength(3);
  });

  it('allows one resend after delivery and invalidates an unconfirmed link after leaving', async () => {
    const { ctx, list, rows } = fixture();
    const row = entry({ mailPending: true });
    rows.push(row);
    await changeVisit(ctx, list, row.receipt, 'resend');
    expect(enqueue).not.toHaveBeenCalled();
    row.mailPending = false;
    await changeVisit(ctx, list, row.receipt, 'resend');
    expect(row.mailVersion).toBe(2);
    row.mailPending = false;
    await changeVisit(ctx, list, row.receipt, 'resend');
    expect(enqueue).toHaveBeenCalledTimes(1);
    await expect(changeVisit(ctx, list, row.confirmation, 'leave')).resolves.toMatchObject({
      state: 'left',
    });
    expect(rows).toHaveLength(0);
  });

  it('previews an invite without accepting it, honors the seven-day boundary, and repeats acceptance safely', async () => {
    const { ctx, list, rows, state } = fixture();
    const invite = randomUUID();
    const row = entry({ inviteToken: invite });
    rows.push(row);
    const read = () => readPublic(ctx, list, { invite });
    const accept = () => changeVisit(ctx, list, invite, 'accept');
    await expect(read()).resolves.toMatchObject({ state: 'expired' });
    await expect(readPublic(ctx, list, { invite: randomUUID() })).resolves.toMatchObject({
      state: 'expired',
    });
    row.invitedAt = new Date(Date.now() - INVITE_MS);
    await expect(accept()).resolves.toMatchObject({ state: 'expired' });
    row.invitedAt = new Date();
    await expect(read()).resolves.toMatchObject({ state: 'invite' });
    expect(row.contactId).toBeNull();
    vi.mocked(accountMembers).mockResolvedValueOnce([]);
    await expect(accept()).rejects.toMatchObject({
      messageKey: 'flows.waitlist.errors.unavailable',
    });
    state.canCreateContact = false;
    await expect(accept()).rejects.toMatchObject({
      messageKey: 'flows.waitlist.errors.unavailable',
    });
    state.canCreateContact = true;
    await expect(accept()).resolves.toMatchObject({ state: 'accepted' });
    await expect(accept()).resolves.toMatchObject({ state: 'accepted' });
    await expect(read()).resolves.toMatchObject({ state: 'accepted' });
    expect(
      vi.mocked(useAction).mock.calls.filter(([, key]) => key === 'contacts.upsert'),
    ).toHaveLength(2);
  });

  it('rejects unavailable workspaces on both public reads and writes', async () => {
    const { ctx, list, state, em } = fixture();
    state.listPresent = false;
    await expect(listBySlug(ctx, list.slug)).rejects.toMatchObject({ status: 404 });
    state.listPresent = true;
    vi.mocked(findAccount).mockResolvedValueOnce(null);
    await expect(listBySlug(ctx, list.slug)).rejects.toMatchObject({ status: 404 });
    vi.mocked(lockLiveAccount).mockResolvedValueOnce(false);
    await expect(listBySlug(ctx, list.slug, true)).rejects.toMatchObject({ status: 404 });
    em.findOne.mockResolvedValueOnce(list).mockResolvedValueOnce(null);
    await expect(listBySlug(ctx, list.slug, true)).rejects.toMatchObject({ status: 404 });
    await expect(listBySlug(ctx, list.slug)).resolves.toBe(list);
    await expect(listBySlug(ctx, list.slug, true)).resolves.toBe(list);
  });
});

describe('waitlist mail', () => {
  it.each(['confirmation', 'invite'] as const)(
    'holds %s mail for pause, balance and sender readiness, then resumes',
    async (kind) => {
      const { ctx, rows, state } = fixture();
      const row =
        kind === 'confirmation'
          ? entry({ mailPending: true, locale: 'es' })
          : entry({
              confirmedAt: new Date(),
              position: 1,
              inviteBatch: batch,
              inviteToken: randomUUID(),
            });
      rows.push(row);
      state.paused = true;
      await run(ctx, row, kind);
      state.paused = false;
      state.balance = 0;
      await run(ctx, row, kind);
      state.balance = 200;
      state.ready = false;
      await run(ctx, row, kind);
      state.ready = true;
      state.wallet = false;
      await run(ctx, row, kind);
      expect(enqueue).toHaveBeenCalledTimes(4);
      expect(enqueue).toHaveBeenLastCalledWith(
        expect.anything(),
        'flows.waitlist_mail',
        expect.objectContaining({ kind, version: row.mailVersion }),
        expect.objectContaining({ delay: 300_000 }),
      );
      expect(state.send).not.toHaveBeenCalled();
      expect(row.invitedAt).toBeNull();
      if (kind === 'confirmation') expect(row.mailPending).toBe(true);
      state.wallet = true;
      await run(ctx, row, kind);
      await run(ctx, row, kind);
      expect(state.send).toHaveBeenCalledTimes(1);
      expect(state.send).toHaveBeenCalledWith(
        expect.objectContaining({
          lineId,
          to: row.email,
          subject:
            kind === 'confirmation' ? 'Confirma tu puesto en la lista' : 'Your invite to Lumen',
        }),
      );
      if (kind === 'invite') expect(row.invitedAt).toBeInstanceOf(Date);
      else expect(row.mailPending).toBe(false);
    },
  );

  it('greets them by the first name they gave, else “there” (C-136)', async () => {
    const { ctx, rows, state } = fixture();
    const named = entry({ mailPending: true, firstName: 'Priya' });
    const plain = entry({ mailPending: true, email: 'other@example.test' });
    rows.push(named, plain);
    await run(ctx, named);
    await run(ctx, plain);
    const bodies = state.send.mock.calls.map(([body]) => (body as { body: string }).body);
    expect(bodies[0]).toContain('Hi Priya,\n\n');
    expect(bodies[1]).toContain('Hi there,\n\n');
  });

  it('ignores stale and deleted work, and waits safely when a workspace has no owner', async () => {
    const { ctx, rows, state } = fixture();
    const row = entry({ mailPending: true });
    await run({ ...ctx, accountId: randomUUID() }, row);
    expect(lockLiveAccount).not.toHaveBeenCalled();
    vi.mocked(lockLiveAccount).mockResolvedValueOnce(false);
    await run(ctx, row);
    state.listPresent = false;
    await run(ctx, row);
    state.listPresent = true;
    await run(ctx, row);
    expect(enqueue).not.toHaveBeenCalled();
    rows.push(row);
    vi.mocked(accountMembers).mockResolvedValueOnce([]);
    await run(ctx, row);
    expect(state.send).not.toHaveBeenCalled();
    expect(enqueue).toHaveBeenCalledTimes(1);
  });

  it('keeps the chosen sender and accepts only ready, active email lines the owner can use', async () => {
    const { ctx, line, state } = fixture();
    state.lines = [
      { ...line, id: 'paused', status: 'paused' },
      { ...line, id: 'phone', kind: 'phone' },
      { ...line, id: 'receive', capabilities: 'receive_only' },
      { ...line, id: 'unverified', address: 'no@other.test' },
      { ...line, id: 'other-owner', personal: true, ownerId: 'someone-else' },
      { ...line, id: 'owner-line', personal: true, ownerId },
      line,
    ];
    await expect(waitlistLine(ctx)).resolves.toBe(line);
    await expect(waitlistLine(ctx, 'other-owner')).resolves.toBeNull();
    await expect(waitlistLine(ctx, 'owner-line')).resolves.toMatchObject({ id: 'owner-line' });
    state.lines.pop();
    await expect(waitlistLine(ctx)).resolves.toMatchObject({ id: 'owner-line' });
    state.domains = false;
    await expect(waitlistLine(ctx)).resolves.toBeNull();
    state.channels = false;
    await expect(waitlistLine(ctx)).resolves.toBeNull();
  });

  it('requeues a refused confirmation and reports unexpected delivery or settlement errors to the worker', async () => {
    const { ctx, rows, state } = fixture();
    const row = entry({ mailPending: true, confirmedAt: new Date(), position: 1 });
    rows.push(row);
    state.send.mockRejectedValueOnce(new AppError('conflict'));
    await run(ctx, row);
    expect(row.mailVersion).toBe(2);
    expect(row.mailPending).toBe(true);
    expect(enqueue).toHaveBeenCalledWith(
      expect.anything(),
      'flows.waitlist_mail',
      expect.objectContaining({ version: 2 }),
      expect.objectContaining({ delay: 300_000 }),
    );
    const retry = new Error('provider timeout');
    state.send.mockRejectedValueOnce(retry);
    await expect(run(ctx, row)).rejects.toBe(retry);
    state.canSettle = false;
    await expect(run(ctx, row)).rejects.toThrow('The waitlist balance could not be settled');
    expect(state.send).toHaveBeenLastCalledWith(
      expect.objectContaining({
        body: expect.stringContaining(`${origin}/join/lumen?key=${row.confirmation}&again=1`),
      }),
    );
    expect(state.send).toHaveBeenCalledTimes(3);
    expect(state.send.mock.calls[1]?.[0]).toEqual(state.send.mock.calls[2]?.[0]);
  });

  it('stops a batch when sending pauses partway through and leaves the capped list open after retry', async () => {
    const { ctx, list, rows, state } = fixture();
    list.capAt250 = true;
    const first = entry({
      confirmedAt: new Date(),
      position: 1,
      inviteBatch: batch,
      inviteToken: randomUUID(),
    });
    const second = entry({
      confirmedAt: new Date(),
      position: 2,
      inviteBatch: batch,
      inviteToken: randomUUID(),
      email: 'next@example.test',
    });
    rows.push(first, second);
    state.send.mockImplementationOnce(async () => {
      state.paused = true;
      return { done: { message: { id: 'first' } } };
    });
    await run(ctx, first, 'invite');
    expect(first.invitedAt).toBeInstanceOf(Date);
    expect(second.invitedAt).toBeNull();
    expect(state.send).toHaveBeenCalledTimes(1);
    const retry = vi.mocked(enqueue).mock.calls[0]?.[2];
    state.paused = false;
    await waitlistMailJob.run(retry, ctx);
    expect(second.invitedAt).toBeInstanceOf(Date);
    expect(state.send).toHaveBeenCalledTimes(2);
    expect(list.open).toBe(true);
  });

  it('does not reserve money for a wrong workspace or an ineligible entry', async () => {
    const { ctx } = fixture();
    const row = entry();
    expect(await gateWaitlist(ctx, randomUUID(), 'test', 'confirmation', [row])).toBe(false);
    expect(await gateWaitlist(ctx, accountId, 'test', 'confirmation', [row])).toBe(false);
    expect(await gateWaitlist(ctx, accountId, 'test', 'invite', [row])).toBe(false);
    row.confirmedAt = new Date();
    expect(await gateWaitlist(ctx, accountId, 'test', 'invite', [row])).toBe(false);
    expect(useAction).not.toHaveBeenCalled();
  });
});

describe('workspace waitlist', () => {
  it('publishes the milestone and confirmed count on Home while open, and keeps the closed playbook accessible', async () => {
    const { ctx, list, rows } = fixture();
    rows.push(entry({ confirmedAt: new Date(), position: 1 }));
    newMilestone(list, 100, new Date('2026-11-28T10:00:00Z'));
    await expect(listView(ctx, accountId)).resolves.toMatchObject({
      on: 1,
      items: [
        {
          key: 'waitlist',
          state: 'on',
          waitlistSummary: {
            confirmed: 1,
            milestone: { passed: 100, next: 250 },
          },
        },
      ],
    });
    await updateWaitlist(ctx, accountId, { open: true, moveByFriends: false, capAt250: true });
    expect(list.moveByFriends).toBe(true);
    await updateWaitlist(ctx, accountId, { open: false, moveByFriends: false, capAt250: true });
    await expect(listView(ctx, accountId)).resolves.toMatchObject({
      on: 0,
      items: [{ key: 'waitlist', state: 'off' }],
    });
    await expect(readWorkspaceWaitlist(ctx, accountId)).resolves.toMatchObject({ state: 'off' });
    for (const n of [250, 500, 1000]) newMilestone(list, n, new Date());
    expect(milestoneOf(list)).toMatchObject({ passed: 1000, next: null });
  });

  it('reports held mail, the earliest deadline of the latest batch, and distinct past rewards', async () => {
    const { ctx, list, rows, state } = fixture();
    const older = new Date('2026-11-28T11:00:00Z');
    const later = new Date('2026-11-28T12:00:00Z');
    rows.push(
      entry({
        confirmedAt: older,
        position: 1,
        reason: 'device',
        reward: 'Old offer',
        inviteBatch: batch,
        invitedAt: older,
      }),
      entry({
        confirmedAt: later,
        position: 2,
        reward: 'Old offer',
        inviteBatch: batch,
        invitedAt: later,
      }),
      entry({ confirmedAt: later, position: 3, reward: '', inviteBatch: randomUUID() }),
      entry({ confirmedAt: later, position: 4, reward: list.reward }),
      entry({ mailPending: true }),
    );
    vi.mocked(accountMembers).mockResolvedValueOnce([]);
    state.paused = true;
    await expect(readWorkspaceWaitlist(ctx, accountId)).resolves.toMatchObject({
      state: 'on',
      confirmed: 4,
      pending: 1,
      waiting: 1,
      flagged: { device: 1 },
      paused: true,
      balanceCents: null,
      confirmationsWaiting: 1,
      line: null,
      sendingInvites: true,
      promises: [{ reward: 'Old offer', count: 2 }],
      lastInvite: { count: 2, until: '2026-12-05T11:00:00.000Z' },
      top: [{ place: 4, reason: null }],
    });
  });

  it('fills the unpublished draft from the workspace profile and enforces Owner-only approval', async () => {
    const { ctx, state, em } = fixture();
    state.listPresent = false;
    state.profile = { businessName: 'Lúmen Notes', line: 'Notes for teams' };
    await expect(readWorkspaceWaitlist(ctx, accountId)).resolves.toMatchObject({
      state: 'ready',
      business: 'Lúmen Notes',
      pitch: 'Notes for teams',
      url: expect.stringContaining('/join/lumen-notes-'),
    });
    expect(em.create).toHaveBeenCalledWith(WaitlistEntity, expect.anything(), { persist: false });
    state.profile = { businessName: '🌱', line: '' };
    await expect(readWorkspaceWaitlist(ctx, accountId)).resolves.toMatchObject({
      url: expect.stringContaining('/join/waitlist-'),
    });
    state.site = false;
    await expect(readWorkspaceWaitlist(ctx, accountId)).resolves.toMatchObject({
      business: 'your business',
      pitch: 'Join the list for early access.',
    });
    await expect(
      updateWaitlist(ctx, accountId, { open: false, capAt250: false, moveByFriends: true }),
    ).resolves.toBeUndefined();
    expect(em.create).toHaveBeenLastCalledWith(
      WaitlistEntity,
      expect.objectContaining({ open: false }),
    );
    await expect(requireWaitlistOwner(ctx, accountId)).resolves.toBeUndefined();
    vi.mocked(accountMembers).mockResolvedValueOnce([
      { userId: ownerId, role: 'teammate', isPrimary: true },
    ]);
    await expect(requireWaitlistOwner(ctx, accountId)).rejects.toMatchObject({ status: 403 });
    await expect(requireWaitlistOwner({ ...ctx, actor: null }, accountId)).rejects.toMatchObject({
      status: 403,
    });
    await expect(
      requireWaitlistOwner({ ...ctx, actor: { ...actor, id: 'teammate' } }, accountId),
    ).rejects.toMatchObject({ status: 403 });
    vi.mocked(lockLiveAccount).mockResolvedValue(false);
    await expect(
      updateWaitlist(ctx, accountId, { open: true, capAt250: false, moveByFriends: true }),
    ).rejects.toMatchObject({ status: 403 });
  });

  it('refuses stale, unaffordable or unavailable batches before queueing any email', async () => {
    const { ctx, list, rows, state } = fixture();
    const row = entry({ confirmedAt: new Date(), position: 1 });
    rows.push(row);
    const version = lineVersion(rows);
    const refused = (reason: string, count = 1, seen = version) =>
      expect(letInWaitlist(ctx, accountId, count, seen)).rejects.toMatchObject({
        messageKey: `flows.waitlist.errors.${reason}`,
      });
    list.open = false;
    await refused('closed');
    list.open = true;
    state.paused = true;
    await refused('paused');
    state.paused = false;
    state.ready = false;
    await refused('line');
    state.ready = true;
    vi.mocked(accountMembers).mockResolvedValueOnce([]);
    await refused('line');
    row.inviteBatch = batch;
    await refused('sending');
    row.inviteBatch = null;
    await refused('lineChanged', 2);
    await refused('lineChanged', 1, 'old');
    state.balance = 0;
    await refused('balance');
    state.wallet = false;
    await refused('balance');
    expect(enqueue).not.toHaveBeenCalled();
    expect(row.inviteBatch).toBeNull();
    state.wallet = true;
    state.balance = 200;
    await letInWaitlist(ctx, accountId, 1, version);
    expect(row.inviteToken).toEqual(expect.any(String));
    expect(enqueue).toHaveBeenCalledWith(
      expect.anything(),
      'flows.waitlist_mail',
      expect.objectContaining({ id: row.inviteBatch, kind: 'invite', lineId }),
      expect.anything(),
    );
  });

  it('requires acknowledgement of the current reward before changing it after sign-ups', async () => {
    const { ctx, list, rows } = fixture();
    await expect(rewardWaitlist(ctx, accountId, 'First reward')).resolves.toMatchObject({
      changed: true,
      count: 0,
    });
    rows.push(entry({ reward: list.reward }));
    await expect(rewardWaitlist(ctx, accountId, list.reward)).resolves.toMatchObject({
      changed: true,
      count: 1,
    });
    await expect(
      rewardWaitlist(ctx, accountId, 'Second reward', list.revision - 1),
    ).resolves.toMatchObject({ changed: false, count: 1 });
    expect(list.reward).toBe('First reward');
    await expect(
      rewardWaitlist(ctx, accountId, 'Second reward', list.revision),
    ).resolves.toMatchObject({ changed: true, count: 1 });
    expect(rows[0]?.reward).toBe('First reward');
    expect(enqueue).not.toHaveBeenCalled();
  });

  it('refuses a signed-in operator who has no workspace', async () => {
    const { ctx, em } = fixture();
    const route = waitlistRoutes.find((bound) => bound.route === getWaitlist);
    if (!route) throw new Error('Missing workspace waitlist route');
    await expect(
      route.handler(
        { params: {}, query: {}, body: undefined },
        { ...ctx, actor: { kind: 'operator', id: randomUUID() } },
      ),
    ).rejects.toMatchObject({ status: 403 });
    expect(em.findOne).not.toHaveBeenCalled();
  });
});
