import { accountMembers } from '@buffcore/modules/identity';
import type { Ctx } from '@buffcore/server';
import { beforeEach, expect, it, vi } from 'vitest';
import { FlowEntity, type FlowStep, type Run, RunEntity, RunStepEntity } from './flow-entity.ts';
import { runKind } from './flow-kinds.ts';
import { queueRun } from './flow-queue.ts';
import { advance } from './flow-run.ts';
import { want } from './flow-step.ts';
import { keepPendingRecipe } from './welcome-recipe.ts';
import { resumeWelcome, stopIfUnopened, welcomeContext } from './welcome-run.ts';

vi.mock('@buffcore/modules/identity', async (original) => ({
  ...(await original<typeof import('@buffcore/modules/identity')>()),
  accountMembers: vi.fn(),
}));
vi.mock('./flow-kinds.ts', () => ({ runKind: vi.fn() }));
vi.mock('./flow-queue.ts', async (original) => ({
  ...(await original<typeof import('./flow-queue.ts')>()),
  queueRun: vi.fn(),
}));
vi.mock('./flow-step.ts', async (original) => ({
  ...(await original<typeof import('./flow-step.ts')>()),
  want: vi.fn(),
}));

const regular = {
  id: 'run',
  accountId: 'team',
  flowId: 'flow',
  position: 2,
  data: {},
  ref: null,
} as Run;
const series = { ...regular, data: { welcome: 'yes' } };
const signedUp = { ...regular, ref: 'event:signed_up:old' };

function context() {
  const find = vi.fn();
  const findOne = vi.fn();
  const execute = vi.fn();
  const ctx = { em: { find, findOne, execute } } as unknown as Ctx;
  return { ctx, find, findOne, execute };
}

beforeEach(() => vi.resetAllMocks());

it('only locks sign-up wakes and leaves ordinary sign-up flows under their original context', async () => {
  const { ctx, findOne, execute } = context();
  await expect(welcomeContext(ctx, regular)).resolves.toBe(ctx);
  expect(execute).not.toHaveBeenCalled();
  findOne.mockResolvedValue({ state: 'on', triggerSettings: {} });
  await expect(welcomeContext(ctx, signedUp)).resolves.toBe(ctx);
  expect(execute).toHaveBeenCalledWith(expect.stringContaining('pg_advisory_xact_lock'), [
    'welcome:team',
  ]);
  expect(findOne).toHaveBeenCalledWith(FlowEntity, { id: 'flow', accountId: 'team' });
});

it('blocks a taken-over or paused series and wakes an active series as its owner', async () => {
  const { ctx, findOne } = context();
  findOne.mockResolvedValueOnce({ state: 'paused', triggerSettings: { welcomeTakenOver: true } });
  await expect(welcomeContext(ctx, signedUp)).resolves.toBeNull();
  findOne.mockResolvedValueOnce({ state: 'on', triggerSettings: { welcomeTakenOver: true } });
  await expect(welcomeContext(ctx, signedUp)).resolves.toBe(ctx);
  findOne.mockResolvedValueOnce({ state: 'paused', playbook: 'welcome' });
  await expect(welcomeContext(ctx, series)).resolves.toBeNull();
  findOne.mockResolvedValue({ state: 'on', playbook: 'welcome' });
  vi.mocked(accountMembers).mockResolvedValueOnce([{ userId: 'sam', role: 'teammate' }] as never);
  await expect(welcomeContext(ctx, series)).resolves.toBeNull();
  vi.mocked(accountMembers).mockResolvedValue([
    { userId: 'sam', role: 'teammate' },
    { userId: 'maya', role: 'owner' },
  ] as never);
  await expect(welcomeContext(ctx, series)).resolves.toMatchObject({
    actor: { id: 'maya', kind: 'member', accountIds: ['team'] },
  });
});

it('leaves early and stale timer wakes alone after rechecking the run', async () => {
  const { ctx, find, findOne } = context();
  const run = { ...series, state: 'waiting' as const, nextAt: new Date('2100-01-01T08:00Z') };
  findOne.mockImplementation(async (entity) =>
    entity === RunEntity ? run : { playbook: 'welcome', state: 'on' },
  );
  vi.mocked(accountMembers).mockResolvedValue([{ userId: 'maya', role: 'owner' }] as never);
  const refresh = vi.fn();
  Object.assign(ctx.em, { refresh });
  const wake = { run: run.id, position: run.position, why: 'time' };
  await advance(ctx, wake);
  expect(find).not.toHaveBeenCalled();
  refresh.mockImplementation(() => {
    run.position += 1;
  });
  await advance(ctx, wake);
  expect(refresh).toHaveBeenCalledTimes(2);
  expect(find).not.toHaveBeenCalled();
});

function activeWorker() {
  const { ctx, find, findOne } = context();
  const run = { ...series, position: 0, state: 'running', nextAt: null } as Run;
  const steps = [0, 1].map((position) => ({
    position,
    kind: 'send',
    settings: { playbookStep: `mail-${position + 1}` },
  }));
  const create = vi.fn();
  findOne.mockImplementation(async (entity) => {
    if (entity === RunEntity) return run;
    if (entity === FlowEntity) return { playbook: 'welcome', state: 'on' };
    return null;
  });
  find.mockResolvedValue(steps);
  Object.assign(ctx.em, { create, refresh: vi.fn() });
  vi.mocked(accountMembers).mockResolvedValue([{ userId: 'maya', role: 'owner' }] as never);
  return { ctx, run, create };
}

it('keeps the quiet-hours reason and queues the next attempt with its due time', async () => {
  const { ctx, run, create } = activeWorker();
  const until = new Date('2100-01-01T08:00Z');
  vi.mocked(runKind).mockResolvedValue({ do: 'wait', until, why: 'quietOver' });
  await advance(ctx, { run: run.id, position: 0, why: 'start' });
  expect(run).toMatchObject({ state: 'waiting', nextAt: until, data: { waitWhy: 'quietOver' } });
  expect(queueRun).toHaveBeenCalledWith(ctx, run, 'time', until, until.toISOString());
  expect(create).not.toHaveBeenCalled();
});

it('records the recipe step on each skip and ends the series when consent is missing', async () => {
  const { ctx, run, create } = activeWorker();
  vi.mocked(runKind)
    .mockResolvedValueOnce({
      do: 'next',
      result: 'skipped',
      reason: 'gateSkipped',
      detail: { why: 'fatigueOver' },
    })
    .mockResolvedValueOnce({
      do: 'next',
      result: 'skipped',
      reason: 'gateSkipped',
      detail: { why: 'consentStopped' },
    });
  await advance(ctx, { run: run.id, position: 0, why: 'start' });
  expect(run).toMatchObject({ state: 'ended', position: 1 });
  expect(create.mock.calls.map(([, step]) => step.detail)).toEqual([
    { why: 'fatigueOver', playbookStep: 'mail-1' },
    { why: 'consentStopped', playbookStep: 'mail-2' },
  ]);
});

it('restores both queued starts and timed wakes when the series resumes', async () => {
  const { ctx, find } = context();
  const waiting = { ...series, id: 'waiting', nextAt: new Date('2026-12-01T18:00:00.000Z') };
  const starting = { ...series, nextAt: null };
  find.mockResolvedValue([starting, waiting]);
  await resumeWelcome(ctx, 'team', 'flow');
  expect(find).toHaveBeenCalledWith(RunEntity, {
    accountId: 'team',
    flowId: 'flow',
    state: { $in: ['running', 'waiting'] },
  });
  expect(queueRun).toHaveBeenNthCalledWith(
    1,
    ctx,
    starting,
    'start',
    undefined,
    expect.any(String),
  );
  expect(queueRun).toHaveBeenNthCalledWith(
    2,
    ctx,
    waiting,
    'time',
    waiting.nextAt,
    expect.any(String),
  );
});

it('pins email versions for pending runs once before a recipe changes', async () => {
  const { ctx, find } = context();
  const first = { ...series, data: { welcome: 'yes' } as Record<string, string> };
  const already = { ...series, data: { welcomePlan: 'saved' } };
  const steps = [
    {
      id: 'wait',
      accountId: 'team',
      flowId: 'flow',
      position: 0,
      kind: 'wait',
      settings: { minutes: 10 },
    },
    {
      id: 'send',
      accountId: 'team',
      flowId: 'flow',
      position: 1,
      kind: 'send',
      settings: { template: 'email' },
    },
  ];
  find
    .mockResolvedValueOnce([first, already])
    .mockResolvedValueOnce(steps)
    .mockResolvedValueOnce([{ id: 'email', currentVersion: 2 }]);
  await keepPendingRecipe(ctx, 'team', 'flow');
  const plan = JSON.parse(first.data.welcomePlan ?? '') as FlowStep[];
  expect(plan).toEqual([
    steps[0],
    { ...steps[1], settings: { template: 'email', templateVersion: 2 } },
  ]);
  expect(already.data.welcomePlan).toBe('saved');
  find.mockClear().mockResolvedValue([first, already]);
  await keepPendingRecipe(ctx, 'team', 'flow');
  expect(find).toHaveBeenCalledOnce();
});

it('checks the latest send and counts a stop only when a message went out', async () => {
  const { ctx, findOne } = context();
  const given = { ctx, accountId: 'team', run: series, step: {} as FlowStep, now: new Date() };
  findOne.mockResolvedValueOnce(null).mockResolvedValueOnce({ reason: 'gateSkipped', detail: {} });
  await expect(stopIfUnopened(given)).resolves.toMatchObject({ do: 'next' });
  await expect(stopIfUnopened(given)).resolves.toEqual({
    do: 'end',
    reason: 'decideEnd',
    detail: undefined,
  });
  expect(want).not.toHaveBeenCalled();
  findOne.mockResolvedValue({ reason: 'sent', detail: { message: 'second' } });
  vi.mocked(want)
    .mockResolvedValueOnce({ done: { opened: ['first'] } as never })
    .mockResolvedValueOnce({ done: { opened: ['second'] } as never });
  await expect(stopIfUnopened(given)).resolves.toMatchObject({
    do: 'end',
    detail: { unopened: 'yes' },
  });
  await expect(stopIfUnopened(given)).resolves.toMatchObject({ do: 'next' });
  expect(findOne).toHaveBeenCalledWith(
    RunStepEntity,
    {
      accountId: 'team',
      runId: 'run',
      kind: 'send',
      position: { $lt: 2 },
    },
    { orderBy: { position: 'desc' } },
  );
  expect(want).toHaveBeenCalledWith(ctx, 'channels.message_opens', { query: { ids: 'second' } });
});
