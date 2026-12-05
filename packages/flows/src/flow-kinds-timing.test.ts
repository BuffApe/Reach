// Timing you can set (C-138) in the step kinds, with what they ask of `contacts` and the run's record
// stood in: a wait until a time on the person's own clock (UTC when it can't know theirs), a Decide on
// whether they did what the wait before it waited for, and End here or Go on for an unopened email.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { KINDS } from './flow-kinds.ts';
import type { StepContext } from './flow-step.ts';
import { want } from './flow-step.ts';
import { stopIfUnopened } from './welcome-run.ts';

vi.mock('./flow-step.ts', async (original) => ({
  ...(await original<typeof import('./flow-step.ts')>()),
  want: vi.fn(),
}));
vi.mock('./welcome-run.ts', () => ({ stopIfUnopened: vi.fn() }));

const findOne = vi.fn();
/** Friday, 20 November 2026, noon in London. */
const now = new Date('2026-11-20T12:00:00Z');
const given = (step: object, steps: object[] = [], subjectKind = 'contact') =>
  ({
    ctx: { em: { findOne } },
    accountId: 'team',
    run: { id: 'run', subjectKind, subjectId: 'person', data: {} },
    step: { position: steps.length, ...step },
    steps: [...steps, step].map((one, position) => ({ position, ...one })),
    now,
  }) as unknown as StepContext;
const decide = (when: object, ifMatch = 'end', otherwise = 'go') => ({
  kind: 'decide',
  settings: { when, ifMatch, otherwise },
});
const waitFor = { kind: 'wait', settings: { event: 'setup_done', withinMinutes: 7200 } };
const waitAWhile = { kind: 'wait', settings: { minutes: 60 } };

beforeEach(() => vi.resetAllMocks());

describe('a wait until a time, their time', () => {
  const at = { kind: 'wait', settings: { at: '09:00', weekdays: true } };

  it('waits for the time on the clock contacts says is theirs', async () => {
    vi.mocked(want).mockResolvedValue({ done: { zone: { name: 'Europe/Madrid' } } });
    await expect(KINDS.wait(given(at))).resolves.toEqual({
      do: 'wait',
      until: new Date('2026-11-23T08:00:00Z'),
    });
    expect(want).toHaveBeenCalledWith(expect.anything(), 'contacts.find', {
      query: { id: 'person' },
    });
  });

  it('counts in UTC when contacts is not there, or the run is about no person', async () => {
    vi.mocked(want).mockResolvedValue({ missing: 'contacts' });
    const utc = { do: 'wait', until: new Date('2026-11-23T09:00:00Z') };
    await expect(KINDS.wait(given(at))).resolves.toEqual(utc);
    vi.mocked(want).mockResolvedValue({ done: { zone: null } });
    await expect(KINDS.wait(given(at))).resolves.toEqual(utc);
    vi.mocked(want).mockClear();
    await expect(KINDS.wait(given(at, [], 'event'))).resolves.toEqual(utc);
    expect(want).not.toHaveBeenCalled();
  });
});

describe('a Decide on what they did while waiting', () => {
  it('ends for anyone whose wait saw the event come, naming it', async () => {
    findOne.mockResolvedValue({ reason: 'waitedEvent' });
    await expect(KINDS.decide(given(decide({ waited: true }), [waitFor]))).resolves.toEqual({
      do: 'end',
      reason: 'decideEnd',
      detail: { waited: 'setup_done' },
    });
    expect(findOne).toHaveBeenCalledWith(expect.anything(), { runId: 'run', position: 0 });
  });

  it('goes on for anyone whose wait gave up, or when she chose Go on', async () => {
    findOne.mockResolvedValue({ reason: 'waitTimedOut' });
    const goes = { do: 'next', result: 'done', reason: 'decideGo' };
    await expect(KINDS.decide(given(decide({ waited: true }), [waitFor]))).resolves.toEqual(goes);
    findOne.mockResolvedValue({ reason: 'waitedEvent' });
    await expect(KINDS.decide(given(decide({ waited: true }, 'go'), [waitFor]))).resolves.toEqual({
      ...goes,
      detail: { waited: 'setup_done' },
    });
  });

  it('has nothing to check when the nearest wait before it waits for no event', async () => {
    const goes = { do: 'next', result: 'done', reason: 'decideGo' };
    await expect(KINDS.decide(given(decide({ waited: true })))).resolves.toEqual(goes);
    await expect(
      KINDS.decide(given(decide({ waited: true }), [waitFor, waitAWhile])),
    ).resolves.toEqual(goes);
    expect(findOne).not.toHaveBeenCalled();
  });
});

describe('a Decide on an unopened email', () => {
  it('ends it as before, unless she chose Go on', async () => {
    const ends = { do: 'end', reason: 'decideEnd', detail: { unopened: 'yes' } };
    vi.mocked(stopIfUnopened).mockResolvedValue(ends as never);
    await expect(KINDS.decide(given(decide({ unopened: true })))).resolves.toEqual(ends);
    await expect(KINDS.decide(given(decide({ unopened: true }, 'go')))).resolves.toEqual({
      do: 'next',
      result: 'done',
      reason: 'decideGo',
    });
    const opened = { do: 'next', result: 'done', reason: 'decideGo' };
    vi.mocked(stopIfUnopened).mockResolvedValue(opened as never);
    await expect(KINDS.decide(given(decide({ unopened: true }, 'go')))).resolves.toEqual(opened);
  });
});
