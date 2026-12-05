// @vitest-environment node
import { AccountMember, User } from '@buffcore/modules/identity';
import { type Ctx, enqueue, useAction } from '@buffcore/server';
import { beforeEach, expect, it, vi } from 'vitest';
import { type UpdateDelivery, UpdateDeliveryEntity } from './delivery-entity.ts';
import { FlowEntity, RunEntity } from './flow-entity.ts';
import type { StepContext } from './flow-step.ts';
import { forgetFlows } from './forget.ts';
import { investorPeople, investorSender } from './investor-people.ts';
import { previewUpdate } from './once-update.ts';
import { BETA_FEEDBACK, BETA_JOINED, type InvestorEdition } from './once-vocabulary.ts';
import { PendingEntity } from './pending-entity.ts';
import { hear, startFromEvent } from './trigger-event.ts';
import { UpdateEntity } from './update-entity.ts';
import { sendUpdateStep } from './update-send.ts';
import { FINISH_JOB } from './update-vocabulary.ts';

vi.mock('@buffcore/server', async (original) => ({
  ...(await original<typeof import('@buffcore/server')>()),
  enqueue: vi.fn(),
  useAction: vi.fn(),
}));

const accountId = 'workspace';
const ownerId = 'owner';
const contact = { id: 'investor', name: 'Priya', email: 'priya@example.test' };
const other = { id: 'other', name: 'Dana', email: 'dana@example.test' };
const now = new Date('2026-11-28T22:00:00Z');
const line = {
  id: 'personal-line',
  address: 'owner@example.test',
  kind: 'email',
  status: 'active',
  capabilities: 'both',
  personal: true,
  ownerId,
};
const owner = { userId: ownerId, role: 'owner', isPrimary: true };
const edition: InvestorEdition = {
  month: '2026-11',
  key: 'reviewed-edition',
  numbers: { paying: 41, revenueCents: 123000 },
  from: line.address,
  lead: 'This month in numbers',
  people: [contact, other],
  atMostCents: 1,
  balanceCents: 100,
};

function fixture() {
  const em = {
    find: vi.fn().mockResolvedValue([]),
    findOne: vi.fn().mockResolvedValue(null),
    count: vi.fn().mockResolvedValue(0),
    execute: vi.fn().mockResolvedValue([]),
    create: vi.fn((_entity, fields: object) => ({ ...fields, id: 'run' })),
    findOneOrFail: vi.fn(),
    nativeUpdate: vi.fn(),
    nativeDelete: vi.fn().mockResolvedValue(0),
  };
  const ctx = {
    em,
    accountId,
    actor: { kind: 'member', id: ownerId, accountIds: [accountId] },
    app: { env: { APE_ENV: 'test' } },
    locale: 'en',
    t: (key: string) => key,
  } as unknown as Ctx;
  return { ctx, em };
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(useAction).mockResolvedValue({ missing: 'not_installed' });
});

it('removes a forgotten contact from a kept investor edition and preserves the other recipient', async () => {
  const { ctx, em } = fixture();
  const sent = { ...edition, sentAt: now.toISOString() };
  const kept = { investor: sent };
  em.find.mockImplementation(async (entity) => (entity === UpdateEntity ? [kept] : []));

  await forgetFlows(ctx, { type: 'contact', id: contact.id, accountId, anonymousId: 'anonymous' });

  expect(em.find).toHaveBeenCalledWith(UpdateEntity, { accountId, investor: { $ne: null } });
  expect(kept.investor).toEqual({ ...sent, people: [other] });
});

it('has no investor sender when the workspace has members but no Owner', async () => {
  const { ctx, em } = fixture();
  em.find.mockResolvedValue([{ ...owner, role: 'teammate' }]);

  await expect(investorSender(ctx, accountId)).resolves.toEqual({
    id: null,
    name: null,
    line: null,
  });
  expect(useAction).not.toHaveBeenCalled();
});

it('excludes investors without email, with a stop, or suppressed after a bounce or complaint', async () => {
  const { ctx, em } = fixture();
  const eligible = { ...contact, consent: 'unknown', zone: { name: 'UTC', from: 'file' } };
  const suppressed = 'suppressed';
  em.count.mockImplementation(async (_entity, where) => Number(where.contactId === suppressed));
  vi.mocked(useAction).mockResolvedValue({
    done: {
      nextCursor: null,
      items: [
        { ...eligible, id: 'without-email', email: null },
        { ...eligible, id: 'stopped', consent: 'stopped' },
        { ...eligible, id: suppressed },
        eligible,
      ],
    },
  });

  await expect(investorPeople(ctx, accountId)).resolves.toEqual([eligible]);
  expect(useAction).toHaveBeenCalledWith(ctx, 'contacts.audience', {
    query: { kind: 'investor', limit: 100 },
  });
  expect(em.count).toHaveBeenCalledWith(UpdateDeliveryEntity, {
    accountId,
    contactId: suppressed,
    outcome: { $in: ['bounced', 'complained'] },
  });
});

it('still previews a kept draft whose sender line was removed', async () => {
  const { ctx, em } = fixture();
  const draft = {
    id: 'draft',
    accountId,
    lineId: 'removed-line',
    channel: 'email',
    status: 'draft',
    topic: 'updates',
    whenKind: 'later',
    subject: 'Launch notes',
    body: 'The saved words.',
  };
  em.findOne.mockImplementation(async (entity, where) =>
    entity === UpdateEntity && where.playbook === 'launch' ? draft : null,
  );
  em.findOneOrFail.mockResolvedValue({ filter: { tag: 'beta user' } });
  vi.mocked(useAction).mockImplementation(async (_ctx, key) =>
    key === 'channels.list_lines'
      ? { done: { items: [{ ...line, id: 'different-line', personal: false }] } }
      : { missing: 'not_installed' },
  );

  await expect(previewUpdate(ctx, accountId, 'launch')).resolves.toMatchObject({
    address: null,
    subject: draft.subject,
    body: draft.body,
    started: { id: draft.id, status: 'draft' },
  });
  expect(draft.lineId).toBe('removed-line');
});

const betaFlow = {
  id: 'beta-flow',
  accountId,
  playbook: BETA_FEEDBACK,
  triggerSettings: { event: BETA_JOINED, betaStartsAt: now.toISOString() },
};

it('only records an event in the request that took it, for the worker to start its runs', async () => {
  const { ctx, em } = fixture();
  await hear(ctx, {
    accountId,
    name: BETA_JOINED,
    personId: contact.id,
    eventId: 'beta-join',
    created: true,
    at: now,
    properties: { plan: 'Pro' },
  });
  expect(em.create).toHaveBeenCalledExactlyOnceWith(
    PendingEntity,
    expect.objectContaining({
      kind: 'event',
      personId: contact.id,
      payload: expect.objectContaining({ name: BETA_JOINED, properties: { plan: 'Pro' } }),
    }),
  );
  expect(em.find).not.toHaveBeenCalled();
  expect(enqueue).not.toHaveBeenCalled();
});

// C-135: the worker starts it as the product, so a workspace with no Owner starts it too.
it.each([
  { scenario: 'before activation', at: new Date(now.getTime() - 1), starts: false },
  { scenario: 'at activation', at: now, starts: true },
])('handles a beta join $scenario', async ({ at, starts }) => {
  const { ctx, em } = fixture();
  em.find.mockImplementation(async (entity) => (entity === FlowEntity ? [betaFlow] : []));

  await startFromEvent(ctx, {
    accountId,
    name: BETA_JOINED,
    personId: contact.id,
    eventId: 'beta-join',
    created: true,
    at,
  });

  if (starts) {
    expect(em.create).toHaveBeenCalledWith(
      RunEntity,
      expect.objectContaining({ flowId: betaFlow.id, subjectId: contact.id }),
    );
    expect(enqueue).toHaveBeenCalledWith(
      ctx,
      'flows.run',
      { run: 'run', position: 0, why: 'start' },
      { key: 'run:0:start' },
    );
  } else {
    expect(em.create).not.toHaveBeenCalled();
    expect(enqueue).not.toHaveBeenCalled();
  }
});

function delivery(investor: InvestorEdition | null = null) {
  const { ctx, em } = fixture();
  const update = {
    id: 'update',
    accountId,
    holdRef: 'reviewed-round',
    status: 'scheduled',
    investor,
  };
  const copy = {
    id: 'copy',
    lineId: line.id,
    contactId: contact.id,
    status: 'scheduled',
    scheduledAt: now,
  } satisfies Pick<UpdateDelivery, 'id' | 'lineId' | 'contactId' | 'status' | 'scheduledAt'>;
  em.findOne.mockImplementation(async (entity) => {
    if (entity === UpdateEntity) return update;
    if (entity === UpdateDeliveryEntity) return copy;
    return null;
  });
  const flowId = 'update-flow';
  const step: StepContext = {
    ctx,
    accountId,
    run: {
      id: 'run',
      accountId,
      flowId,
      subjectKind: 'contact',
      subjectId: contact.id,
      state: 'running',
      position: 0,
      ref: null,
      data: { round: update.holdRef },
      startedAt: now,
      nextAt: null,
      waitEvent: null,
      endedAt: null,
    },
    step: {
      id: 'send-step',
      accountId,
      flowId,
      position: 0,
      kind: 'send',
      settings: { update: update.id },
    },
    now,
  };
  return { ctx, em, copy, step };
}

it.each([
  { unavailable: 'contacts.find', needs: 'contacts' },
  { unavailable: 'channels.list_lines', needs: 'channels' },
])('skips a marketing copy when $unavailable is unavailable', async ({ unavailable, needs }) => {
  const { ctx, copy, step } = delivery();
  vi.mocked(useAction).mockImplementation(async (_ctx, key) => {
    if (key === unavailable) return { missing: 'not_offered' };
    if (key === 'contacts.find') return { done: contact };
    throw new Error(`Unexpected action: ${key}`);
  });

  await expect(sendUpdateStep(step)).resolves.toEqual({
    do: 'next',
    result: 'skipped',
    reason: 'missing',
    detail: { needs },
  });
  expect(copy.status).toBe('skipped');
  expect(enqueue).toHaveBeenCalledWith(
    ctx,
    FINISH_JOB,
    { update: 'update' },
    { key: 'update-finish:update' },
  );
});

function investorDelivery(state: 'stopped' | 'unknown') {
  const given = delivery(edition);
  given.em.find.mockImplementation(async (entity) => {
    if (entity === AccountMember) return [owner];
    if (entity === User) return [{ id: ownerId, name: 'Maya' }];
    return [];
  });
  const answers: Record<string, unknown> = {
    'contacts.find': { ...contact, kind: 'investor', zone: { name: 'UTC', from: 'file' } },
    'contacts.can_send': { state },
    'channels.list_lines': { items: [line] },
    'channels.list_domains': { items: [{ name: 'example.test', status: 'ready' }] },
  };
  vi.mocked(useAction).mockImplementation(async (_ctx, key) => {
    if (key in answers) return { done: answers[key] };
    throw new Error(`Unexpected action: ${key}`);
  });
  return given;
}

it('skips an investor copy when the recipient has stopped since review', async () => {
  const { ctx, copy, step } = investorDelivery('stopped');

  await expect(sendUpdateStep(step)).resolves.toEqual({
    do: 'next',
    result: 'skipped',
    reason: 'gateSkipped',
  });
  expect(copy.status).toBe('skipped');
  expect(enqueue).toHaveBeenCalledWith(
    ctx,
    FINISH_JOB,
    { update: 'update' },
    { key: 'update-finish:update:copy' },
  );
});

it('reschedules an investor copy for the end of quiet hours without closing the edition', async () => {
  const { copy, step } = investorDelivery('unknown');
  const morning = new Date('2026-11-29T08:00:00Z');

  await expect(sendUpdateStep(step)).resolves.toEqual({ do: 'wait', until: morning });
  expect(copy).toMatchObject({ status: 'scheduled', scheduledAt: morning });
  expect(enqueue).not.toHaveBeenCalled();
});
