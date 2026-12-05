// A decide step (C-066), with what it asks of `contacts` stood in: a tag it cannot ask about skips the
// step and says which package is missing; a fact her product sent as a number reads as its digits (C-135).
import { AppError } from '@buffcore/server';
import { beforeEach, expect, it, vi } from 'vitest';
import { KINDS, runKind } from './flow-kinds.ts';
import type { StepContext } from './flow-step.ts';
import { want } from './flow-step.ts';

vi.mock('./flow-step.ts', async (original) => ({
  ...(await original<typeof import('./flow-step.ts')>()),
  want: vi.fn(),
}));

const decide = (when: object, data: object = {}) =>
  ({
    ctx: {},
    accountId: 'team',
    run: { subjectKind: 'contact', subjectId: 'person', data },
    step: { kind: 'decide', settings: { when, ifMatch: 'go', otherwise: 'end' } },
    now: new Date(),
  }) as unknown as StepContext;

beforeEach(() => vi.resetAllMocks());

it('skips a tag it cannot ask about, and says which package is missing', async () => {
  vi.mocked(want).mockResolvedValue({ missing: 'contacts' });
  await expect(KINDS.decide(decide({ tag: 'beta' }))).resolves.toMatchObject({
    result: 'skipped',
    reason: 'missing',
  });
});

it('skips a step another package refuses for want of someone signed in, and says so', async () => {
  vi.mocked(want).mockRejectedValue(
    new AppError({ code: 'unauthorized', status: 401, messageKey: 'core.errors.unauthorized' }),
  );
  await expect(runKind(decide({ tag: 'beta' }))).resolves.toEqual({
    do: 'next',
    result: 'skipped',
    reason: 'noAccess',
  });
});

it('skips a tag for a run about no person', async () => {
  const about = decide({ tag: 'beta' });
  await expect(
    KINDS.decide({ ...about, run: { ...about.run, subjectKind: 'event' } }),
  ).resolves.toEqual({ do: 'next', result: 'skipped', reason: 'noPerson' });
  expect(want).not.toHaveBeenCalled();
});

it('reads a number her product sent as its digits', async () => {
  await expect(KINDS.decide(decide({ data: 'seats', equals: '3' }, { seats: 3 }))).resolves.toEqual(
    { do: 'next', result: 'done', reason: 'decideGo' },
  );
  await expect(KINDS.decide(decide({ data: 'seats', equals: '3' }, { seats: 4 }))).resolves.toEqual(
    { do: 'end', reason: 'decideEnd' },
  );
});
