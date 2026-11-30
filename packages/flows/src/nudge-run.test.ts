import type { Ctx } from '@buffcore/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Run } from './flow-entity.ts';
import type { StepContext } from './flow-step.ts';
import { nudgeContext, nudgeRun, nudgeStop } from './nudge-run.ts';

const fake = vi.hoisted(() => ({
  events: vi.fn(),
  replies: vi.fn(),
  owner: vi.fn(),
  find: vi.fn(),
  findOne: vi.fn(),
  execute: vi.fn(),
}));

vi.mock('./nudge-facts.ts', () => ({ eventPeople: fake.events }));
vi.mock('./welcome-message-facts.ts', () => ({ repliesToMessages: fake.replies }));
vi.mock('./waitlist-store.ts', () => ({ ownerContext: fake.owner }));

const ctx = {
  em: { find: fake.find, findOne: fake.findOne, execute: fake.execute },
} as unknown as Ctx;
const run = {
  id: 'run',
  flowId: 'flow',
  accountId: 'workspace',
  subjectId: 'person',
  data: { nudge: 'trial-ending' },
} as unknown as Run;
const now = new Date('2026-11-28T14:00:00Z');
const given = (kind: string, playback = run) =>
  ({
    ctx,
    run: playback,
    accountId: run.accountId,
    step: { kind },
    now,
  }) as StepContext;

describe('stopping nudges on the worker', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    fake.events.mockResolvedValue(new Set());
    fake.replies.mockResolvedValue([]);
    fake.find.mockResolvedValue([]);
  });

  it('uses the workspace owner only for an active, managed nudge', async () => {
    expect(nudgeRun(run)).toBe(true);
    expect(nudgeRun({ ...run, data: {} })).toBe(false);
    fake.findOne.mockResolvedValue({ playbook: 'trial-ending', state: 'paused' });
    expect(await nudgeContext(ctx, run)).toBeNull();
    fake.findOne.mockResolvedValue({ playbook: null, state: 'on' });
    expect(await nudgeContext(ctx, run)).toBeNull();
    fake.findOne.mockResolvedValue({ playbook: 'trial-ending', state: 'on' });
    fake.owner.mockResolvedValue(ctx);
    expect(await nudgeContext(ctx, run)).toBe(ctx);
    expect(fake.owner).toHaveBeenCalledExactlyOnceWith(ctx, 'workspace');
  });

  it('waits when event facts cannot be checked and stops for a payment or first note', async () => {
    expect(await nudgeStop(given('wait'))).toBeUndefined();
    expect(fake.events).not.toHaveBeenCalled();
    fake.events.mockResolvedValueOnce(null).mockResolvedValue(new Set(['person']));
    expect(await nudgeStop(given('send'))).toEqual({
      do: 'wait',
      until: new Date('2026-11-28T14:01:00Z'),
    });
    expect(await nudgeStop(given('decide'))).toEqual({ do: 'end', reason: 'decideEnd' });
    expect(fake.events).toHaveBeenLastCalledWith(ctx, 'order_paid', ['person']);
    expect(await nudgeStop(given('send', { ...run, data: { nudge: 'onboarding' } }))).toEqual({
      do: 'end',
      reason: 'decideEnd',
    });
    expect(fake.events).toHaveBeenLastCalledWith(ctx, 'note_created', ['person']);
    expect(fake.replies).not.toHaveBeenCalled();
  });

  it('checks replies to prior sends and only alerts after both emails went', async () => {
    fake.find.mockResolvedValue([{ detail: { playbookStep: 'mail', message: 'message' } }]);
    fake.replies.mockResolvedValueOnce([{ answeredId: 'message' }]);
    expect(await nudgeStop(given('send'))).toEqual({ do: 'end', reason: 'decideEnd' });
    expect(fake.replies).toHaveBeenCalledWith(ctx, ['message']);
    expect(await nudgeStop(given('alert'))).toEqual({
      do: 'next',
      result: 'skipped',
      reason: 'decideGo',
    });
    fake.find.mockResolvedValue([
      { detail: { playbookStep: 'mail', message: 'message' } },
      { detail: { playbookStep: 'mail-2' } },
    ]);
    expect(await nudgeStop(given('alert'))).toBeUndefined();
  });
});
