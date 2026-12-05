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

  it('goes on only for an active, managed nudge, without borrowing the owner', async () => {
    expect(nudgeRun(run)).toBe(true);
    expect(nudgeRun({ ...run, data: {} })).toBe(false);
    fake.findOne.mockResolvedValue({ playbook: 'trial-ending', state: 'paused' });
    expect(await nudgeContext(ctx, run)).toBeNull();
    fake.findOne.mockResolvedValue({ playbook: null, state: 'on' });
    expect(await nudgeContext(ctx, run)).toBeNull();
    fake.findOne.mockResolvedValue({ playbook: 'trial-ending', state: 'on' });
    expect(await nudgeContext(ctx, run)).toBe(ctx);
    expect(fake.owner).not.toHaveBeenCalled();
  });

  it('leaves a payment, a first note and a reply to the stop rules (C-138: run-stop.test.ts)', async () => {
    for (const kind of ['wait', 'send', 'decide'])
      expect(await nudgeStop(given(kind))).toBeUndefined();
    expect(fake.events).not.toHaveBeenCalled();
    expect(fake.replies).not.toHaveBeenCalled();
  });

  it('only alerts after both emails went', async () => {
    fake.find.mockResolvedValue([{ detail: { playbookStep: 'mail', message: 'message' } }]);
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
