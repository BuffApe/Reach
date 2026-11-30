import { createI18n } from '@buffcore/i18n';
import type { Ctx } from '@buffcore/server';
import { beforeEach, expect, it, vi } from 'vitest';
import {
  type Flow,
  type FlowStep,
  type Run,
  type RunStep,
  RunStepEntity,
  StepEntity,
} from './flow-entity.ts';
import { want } from './flow-step.ts';
import en from './locales/welcome-en.ts';
import { openedMessages, repliesToMessages } from './welcome-message-facts.ts';
import { welcomeProgress } from './welcome-progress.ts';

vi.mock('./flow-step.ts', () => ({ want: vi.fn() }));

const t = createI18n({ catalogs: [{ en }], locale: 'en' }).forLocale('en');
const flow = {
  id: 'flow',
  accountId: 'team',
  playbookRecipe: [{ id: 'tell', title: 'Tell me' }],
} as Flow;
const at = (hours: number) => new Date(Date.UTC(2099, 0, 1, hours));
const run = (id: string, fields: Partial<Run> = {}) =>
  ({
    id,
    subjectId: id,
    state: 'running',
    position: 0,
    startedAt: at(0),
    nextAt: null,
    data: {},
    ...fields,
  }) as Run;
const step = (position: number, kind: FlowStep['kind'], settings: FlowStep['settings']) =>
  ({ position, kind, settings }) as FlowStep;
const send = (position: number, n: number) => step(position, 'send', { playbookStep: `mail-${n}` });
const log = (runId: string, reason: RunStep['reason'], detail: RunStep['detail']) =>
  ({ runId, reason, detail }) as RunStep;
const sent = (runId: string, message: string, n = 1) =>
  log(runId, 'sent', { message, playbookStep: `mail-${n}` });
const reply = (answeredId: string, hour: number, threadId: string | null = null) => ({
  answeredId,
  at: at(hour).toISOString(),
  threadId,
});

function data(runs: Run[] = [], steps: FlowStep[] = [], logs: RunStep[] = []) {
  const find = vi.fn(async (entity) => {
    if (entity === StepEntity) return steps;
    if (entity === RunStepEntity) return logs;
    return runs;
  });
  return { ctx: { t, em: { find } } as unknown as Ctx, find };
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(want).mockResolvedValue({ missing: 'package' });
});

it('reads an empty series without looking for message facts or run steps', async () => {
  const { ctx, find } = data();
  await expect(welcomeProgress(ctx, flow)).resolves.toEqual({
    emails: [],
    next: [],
    neverOpened: [],
    stopped: 0,
    notAgreed: 0,
    replied: 0,
    latest: null,
  });
  expect(find).not.toHaveBeenCalledWith(RunStepEntity, expect.anything());
  expect(want).not.toHaveBeenCalled();
});

it('rolls up replies by person for Home and uses the latest reply only when asked to tell', async () => {
  const { ctx, find } = data(
    [run('Maya'), run('Sam')],
    [],
    [
      sent('Maya', 'first'),
      sent('Maya', 'second', 2),
      sent('Sam', 'third'),
      log('Sam', 'decideEnd', { unopened: 'yes' }),
    ],
  );
  vi.mocked(want).mockImplementation(async (_ctx, key) => {
    if (key === 'conversations.playbook_replies')
      return {
        done: {
          replies: [reply('first', 1), reply('second', 3, 'thread-2'), reply('third', 2)],
        } as never,
      };
    return { done: { name: 'Maya Torres', zone: null } as never };
  });
  await expect(welcomeProgress(ctx, flow, false)).resolves.toMatchObject({
    latest: { name: 'Maya Torres', thread: 'thread-2' },
    replied: 2,
    stopped: 1,
    next: [],
    neverOpened: [],
  });
  expect(find).not.toHaveBeenCalledWith(StepEntity, expect.anything(), expect.anything());
  await expect(welcomeProgress(ctx, { ...flow, playbookRecipe: [] }, false)).resolves.toMatchObject(
    { latest: null, replied: 2 },
  );
  expect(want).not.toHaveBeenCalledWith(ctx, 'channels.message_opens', expect.anything());
});

it('uses the saved recipe for waiting people and distinguishes consent skips from later opt-outs', async () => {
  const steps = [send(0, 1), step(1, 'wait', { minutes: 120 }), step(2, 'decide', {}), send(3, 2)];
  const archived = [send(0, 1), step(1, 'wait', { minutes: 180 }), send(2, 3)];
  const { ctx } = data(
    [
      run('Zed', { state: 'waiting', position: 1, nextAt: at(2) }),
      run('Ana', { state: 'waiting', position: 0, nextAt: at(2), data: { waitWhy: 'quietOver' } }),
      run('Bea', { state: 'held', position: 1, data: { welcomePlan: JSON.stringify(archived) } }),
      run('No next email', { state: 'waiting', position: 4 }),
      run('Stopped', { state: 'ended' }),
      run('Never agreed', { state: 'ended' }),
      run('Opted out later', { state: 'ended' }),
      run('Weekly limit', { state: 'done' }),
      run('Missing gate reason', { state: 'ended' }),
      run('No message reference', { state: 'done' }),
    ],
    steps,
    [
      sent('Zed', 'opened'),
      sent('Bea', 'still-unopened'),
      sent('Opted out later', 'old'),
      log('Opted out later', 'gateSkipped', { why: 'consentStopped' }),
      log('Never agreed', 'gateSkipped', { why: 'consentTopicUnknown' }),
      log('Stopped', 'decideEnd', { unopened: 'yes' }),
      log('Weekly limit', 'gateSkipped', { why: 'weeklyLimit' }),
      log('Missing gate reason', 'gateSkipped', {}),
      log('No message reference', 'sent', { playbookStep: 'mail-1' }),
    ],
  );
  vi.mocked(want).mockImplementation(async (_ctx, key, input) => {
    if (key === 'channels.message_opens') return { done: { opened: ['opened'] } as never };
    if (key !== 'contacts.find') return { missing: key };
    const { id } = (input as { query: { id: string } }).query;
    if (id === 'Bea') return { missing: 'contacts' };
    return { done: { name: id, zone: id === 'Ana' ? { name: 'Europe/Madrid' } : null } as never };
  });
  await expect(welcomeProgress(ctx, flow)).resolves.toMatchObject({
    emails: [
      { id: 'mail-1', sent: 4, opened: 1 },
      { id: 'mail-2', sent: 0, opened: 0 },
    ],
    notAgreed: 1,
    neverOpened: ['Stopped'],
    replied: 0,
    next: [
      {
        id: 'Ana',
        name: 'Ana',
        at: at(2).toISOString(),
        zone: 'Europe/Madrid',
        number: 1,
        quiet: true,
        ifOpened: false,
      },
      {
        id: 'Zed',
        name: 'Zed',
        at: at(2).toISOString(),
        zone: 'UTC',
        number: 2,
        quiet: false,
        ifOpened: true,
      },
      {
        id: 'Bea',
        name: 'Unnamed person',
        at: at(3).toISOString(),
        zone: 'UTC',
        number: 2,
        quiet: false,
        ifOpened: false,
      },
    ],
  });
});

it('limits message fact calls to 100 IDs, keeps known opens and sorts replies across batches', async () => {
  const ids = Array.from({ length: 201 }, (_, n) => `message-${n}`);
  const ctx = data().ctx;
  vi.mocked(want)
    .mockResolvedValueOnce({ done: { opened: ['message-0'] } as never })
    .mockResolvedValueOnce({ missing: 'channels' })
    .mockResolvedValueOnce({ done: { opened: ['message-200'] } as never })
    .mockResolvedValueOnce({ done: { replies: [reply('message-1', 1)] } as never })
    .mockResolvedValueOnce({ missing: 'conversations' })
    .mockResolvedValueOnce({ done: { replies: [reply('message-200', 2)] } as never });
  expect([...(await openedMessages(ctx, ids))]).toEqual(['message-0', 'message-200']);
  expect((await repliesToMessages(ctx, ids)).map((one) => one.answeredId)).toEqual([
    'message-200',
    'message-1',
  ]);
  expect(
    vi
      .mocked(want)
      .mock.calls.map(
        ([, , input]) => (input as { query: { ids: string } }).query.ids.split(',').length,
      ),
  ).toEqual([100, 100, 1, 100, 100, 1]);
});
