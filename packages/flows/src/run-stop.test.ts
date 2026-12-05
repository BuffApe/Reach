import type { Ctx } from '@buffcore/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Run } from './flow-entity.ts';
import type { StepContext } from './flow-step.ts';
import { stopFor } from './run-stop.ts';
import { startingStops, stopsOf } from './stop-rules.ts';

const fake = vi.hoisted(() => ({ want: vi.fn(), replies: vi.fn(), find: vi.fn() }));

vi.mock('./flow-step.ts', () => ({ want: fake.want }));
vi.mock('./welcome-message-facts.ts', () => ({ repliesToMessages: fake.replies }));

const ctx = { em: { find: fake.find } } as unknown as Ctx;
const started = new Date('2026-11-27T10:00:00Z');
const run = {
  id: 'run',
  flowId: 'flow',
  accountId: 'workspace',
  subjectKind: 'contact',
  subjectId: 'person',
  startedAt: started,
  data: {},
} as unknown as Run;
const now = new Date('2026-11-28T14:00:00Z');
const given = (kind: string, about = run) =>
  ({ ctx, run: about, accountId: run.accountId, step: { kind }, now }) as StepContext;
/** `contacts.event_facts` answering who did it. */
const did = (people: string[]) => ({ done: { connected: true, people } });

describe('a flow’s stop rules (C-138)', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    fake.want.mockResolvedValue(did([]));
    fake.replies.mockResolvedValue([]);
    fake.find.mockResolvedValue([]);
  });

  it('starts every flow on a reply, and each nudge on its own event as before', () => {
    expect(startingStops(null)).toEqual({ reply: true, events: [] });
    expect(startingStops('welcome')).toEqual({ reply: true, events: [] });
    expect(startingStops('trial-ending')).toEqual({ reply: true, events: ['order_paid'] });
    expect(startingStops('onboarding')).toEqual({ reply: true, events: ['note_created'] });
    const hers = { reply: false, events: ['setup_done'] };
    expect(stopsOf({ stops: hers, playbook: 'trial-ending' })).toBe(hers);
    expect(stopsOf({ stops: null, playbook: 'onboarding' }).events).toEqual(['note_created']);
  });

  it('is asked only before a send, an alert or a decide, of a run about a person', async () => {
    const rules = { reply: true, events: ['order_paid'] };
    expect(await stopFor(given('wait'), rules, false)).toBeUndefined();
    expect(await stopFor(given('tag'), rules, false)).toBeUndefined();
    const event = { ...run, subjectKind: 'event' } as Run;
    expect(await stopFor(given('send', event), rules, false)).toBeUndefined();
    expect(fake.want).not.toHaveBeenCalled();
  });

  it('stops for her product’s event since the run started, naming it', async () => {
    fake.want.mockResolvedValueOnce(did([])).mockResolvedValueOnce(did(['person']));
    const rules = { reply: false, events: ['setup_done', 'order_paid'] };
    expect(await stopFor(given('send'), rules, false)).toEqual({
      do: 'end',
      reason: 'stopEvent',
      detail: { event: 'order_paid' },
    });
    expect(fake.want).toHaveBeenLastCalledWith(ctx, 'contacts.event_facts', {
      query: { name: 'order_paid', ids: 'person', since: started.toISOString() },
    });
  });

  it('goes on when contacts can’t answer, and a nudge waits a minute as it did', async () => {
    fake.want.mockResolvedValue({ missing: 'contacts' });
    const rules = startingStops('trial-ending');
    expect(await stopFor(given('send'), { ...rules, reply: false }, false)).toBeUndefined();
    expect(await stopFor(given('decide'), rules, true)).toEqual({
      do: 'wait',
      until: new Date('2026-11-28T14:01:00Z'),
    });
    // A nudge counts the event at any time, as it always did.
    expect(fake.want).toHaveBeenLastCalledWith(ctx, 'contacts.event_facts', {
      query: { name: 'order_paid', ids: 'person' },
    });
  });

  it('stops for a reply to an email this run sent, only while that rule is on', async () => {
    expect(await stopFor(given('send'), { reply: true, events: [] }, false)).toBeUndefined();
    expect(fake.replies).not.toHaveBeenCalled();
    fake.find.mockResolvedValue([{ detail: { message: 'm1' } }, { detail: {} }]);
    fake.replies.mockResolvedValue([{ answeredId: 'm1' }]);
    expect(await stopFor(given('send'), { reply: false, events: [] }, false)).toBeUndefined();
    expect(await stopFor(given('alert'), { reply: true, events: [] }, false)).toEqual({
      do: 'end',
      reason: 'stopReply',
    });
    expect(fake.replies).toHaveBeenCalledWith(ctx, ['m1']);
  });
});
