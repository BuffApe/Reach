// @vitest-environment node
import type { Ctx } from '@buffcore/server';
import { beforeEach, expect, it, vi } from 'vitest';
import { costOf } from './cost.ts';
import { UpdateDeliveryEntity } from './delivery-entity.ts';
import { want } from './flow-step.ts';
import { investorPeople, investorSender, quietFor } from './investor-people.ts';
import { investorView, sendInvestor } from './investor-update.ts';
import { isPaused } from './pause.ts';
import { holdWhole, putOn } from './update-approve.ts';
import { UpdateEntity } from './update-entity.ts';
import { chargedOf } from './update-status.ts';

vi.mock('./cost.ts', () => ({ costOf: vi.fn() }));
vi.mock('./flow-step.ts', () => ({ want: vi.fn() }));
vi.mock('./investor-people.ts', () => ({
  investorPeople: vi.fn(),
  investorSender: vi.fn(),
  quietFor: vi.fn(),
}));
vi.mock('./once-lock.ts', () => ({ lockOnce: vi.fn() }));
vi.mock('./pause.ts', () => ({ isPaused: vi.fn() }));
vi.mock('./playbook-read.ts', () => ({ businessOf: async () => 'Lumen' }));
vi.mock('./update-approve.ts', () => ({ holdWhole: vi.fn(), putOn: vi.fn() }));
vi.mock('./update-flow.ts', () => ({ syncFlow: vi.fn() }));
vi.mock('./update-status.ts', () => ({ chargedOf: vi.fn() }));

const numbers = { paying: 41, revenueCents: 123000 };
const person = {
  id: 'priya',
  name: 'Priya',
  email: 'priya@example.test',
  consent: 'unknown',
  heard: null,
  zone: { name: 'UTC', from: 'file' as const },
};
const sender = {
  id: 'owner',
  name: 'Maya',
  line: {
    id: 'personal',
    address: 'maya@example.test',
    kind: 'email',
    status: 'active',
    capabilities: 'both',
    personal: true,
  },
};

let editions: object[];
let copies: object[];
function context(id = 'owner') {
  const em = {
    find: vi.fn(async (entity: unknown) => (entity === UpdateDeliveryEntity ? copies : editions)),
    create: vi.fn((_table: unknown, row: object) => ({ id: 'made', ...row })),
    flush: vi.fn(),
    transactional: async (work: (em: unknown) => unknown) => work(em),
  };
  return {
    ctx: { em, actor: { id }, locale: 'en', t: (key: string) => key } as unknown as Ctx,
    em,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  editions = [];
  copies = [];
  vi.mocked(want).mockResolvedValue({ done: { numbers } });
  vi.mocked(investorPeople).mockResolvedValue([person]);
  vi.mocked(investorSender).mockResolvedValue(sender);
  vi.mocked(isPaused).mockResolvedValue(false);
  vi.mocked(quietFor).mockReturnValue(false);
  vi.mocked(costOf).mockResolvedValue({
    step: { check: 'cost', result: 'send', reason: 'costWithin', detail: {} },
    cost: {
      metered: true,
      emails: 1,
      atMostCents: 1,
      shortCents: 0,
      balanceCents: 40,
      held: false,
    },
  });
  vi.mocked(holdWhole).mockResolvedValue(true);
  vi.mocked(chargedOf).mockResolvedValue(0);
});

it.each(['nobody', 'paused', 'line', 'stripe', 'quiet', 'short'])(
  'reports a %s block before making an edition',
  async (block) => {
    if (block === 'nobody') vi.mocked(investorPeople).mockResolvedValue([]);
    if (block === 'paused') vi.mocked(isPaused).mockResolvedValue(true);
    if (block === 'line') vi.mocked(investorSender).mockResolvedValue({ ...sender, line: null });
    if (block === 'stripe') vi.mocked(want).mockResolvedValue({ missing: 'contacts' });
    if (block === 'quiet') vi.mocked(quietFor).mockReturnValue(true);
    if (block === 'short') {
      const quote = await costOf(context().ctx, { ref: 'fixture', channel: 'email' }, 1, {
        hold: false,
        toSelf: false,
      });
      vi.mocked(costOf).mockResolvedValue({ ...quote, step: { ...quote.step, result: 'hold' } });
    }
    const { ctx, em } = context();
    const view = await investorView(ctx, 'account');
    expect(view.block).toBe(block);
    await expect(
      sendInvestor(ctx, 'account', { key: view.key, body: 'Hello' }),
    ).rejects.toMatchObject({ messageKey: `flows.once.errors.${block}` });
    expect(em.create).not.toHaveBeenCalled();
  },
);

it('rechecks the sender, roster, limits and words before accepting an edition', async () => {
  const { ctx } = context();
  const { key } = await investorView(ctx, 'account');
  vi.mocked(investorPeople).mockResolvedValueOnce([{ ...person, email: 'changed@example.test' }]);
  await expect(sendInvestor(ctx, 'account', { key, body: 'Hello' })).rejects.toMatchObject({
    messageKey: 'flows.once.errors.changed',
  });
  await expect(
    sendInvestor(context('teammate').ctx, 'account', { key, body: 'Hello' }),
  ).rejects.toMatchObject({ status: 403 });
  await expect(
    sendInvestor(ctx, 'account', {
      key,
      body: 'Open https://bit.ly/one https://tinyurl.com/two https://bit.ly/three now.',
    }),
  ).rejects.toMatchObject({ messageKey: 'flows.once.errors.spam' });
  vi.mocked(holdWhole).mockResolvedValueOnce(false);
  await expect(sendInvestor(ctx, 'account', { key, body: 'Hello' })).rejects.toMatchObject({
    messageKey: 'flows.once.errors.short',
  });
  expect(putOn).not.toHaveBeenCalled();
});

it('creates one reviewed edition, reads the sent copy list, and does not queue it again', async () => {
  const { ctx, em } = context();
  const { key } = await investorView(ctx, 'account');
  expect(await sendInvestor(ctx, 'account', { key, body: 'Approved words' })).toMatchObject({
    key,
    canSend: false,
    block: 'sending',
    body: 'Approved words',
  });
  expect(em.create).toHaveBeenCalledWith(
    UpdateEntity,
    expect.objectContaining({
      lineId: sender.line.id,
      status: 'scheduled',
    }),
  );
  const made = em.create.mock.results[0]?.value as { investor: object };
  const sentAt = new Date().toISOString();
  editions = [{ ...made, status: 'sent', investor: { ...made.investor, sentAt } }];
  copies = [{ contactId: person.id }];
  expect(await sendInvestor(ctx, 'account', { key, body: 'Repeat' })).toMatchObject({
    sent: { at: sentAt, cents: 0 },
    people: [{ id: person.id }],
    body: 'Approved words',
  });
  expect(putOn).toHaveBeenCalledTimes(1);
  editions = [{ ...made, status: 'sent' }];
  expect(await investorView(ctx, 'account')).toMatchObject({ sent: null, block: 'failed' });
  editions = [{ ...made, status: 'scheduled' }];
  expect(await investorView(ctx, 'account')).toMatchObject({ sent: null, block: 'sending' });
});

it('brings forward the last sent numbers and replaces the generated lead when the Owner kept it', async () => {
  const { ctx } = context();
  const previous = { paying: 35, revenueCents: 105000 };
  editions = [
    {
      body: 'Original numbers.\n\nThe narrative.',
      investor: {
        month: '2000-01',
        numbers: previous,
        sentAt: '2000-01-30',
        lead: 'Original numbers.',
      },
    },
  ];
  const first = await investorView(ctx, 'account');
  expect(first).toMatchObject({ previous, numbers });
  expect(first.body).toMatch(/The narrative\.$/);
  expect(first.body).not.toContain('Original numbers.');
  editions = [
    {
      body: 'Owner revised it.',
      investor: {
        month: '2000-01',
        numbers: previous,
        sentAt: '2000-01-30',
        lead: 'Original numbers.',
      },
    },
  ];
  expect((await investorView(ctx, 'account')).body).toContain('Owner revised it.');
});
