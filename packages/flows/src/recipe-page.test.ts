import { describe, expect, it } from 'vitest';
import {
  durationOf,
  messageIdOf,
  moved,
  restored,
  rowId,
  rowIndex,
  type Step,
  sameStart,
  startOf,
  stepsOf,
  triggerFor,
  waitIdOf,
  waitOf,
  withMessage,
  without,
} from './recipe-page.ts';

const send = (subject: string, body: string): Step => ({
  kind: 'send',
  settings: { channel: 'email', topic: 'updates', transactional: false, subject, body },
});
const alert: Step = { kind: 'alert', settings: { text: 'Look' } };
const messages = [
  { id: 'welcome', subject: 'Welcome', body: 'Hi.' },
  { id: 'thanks', subject: 'Thanks', body: 'Thank you.' },
];

describe('the recipe page', () => {
  it('names a row by its place, and finds the place again', () => {
    expect(rowId(3)).toBe('step-3');
    expect(rowIndex('step-3')).toBe(3);
    expect(rowIndex('when')).toBe(-1);
    expect(rowIndex('step-x')).toBe(-1);
  });

  it('knows a wait of a fixed length, and any other', () => {
    expect(waitIdOf(waitOf('2d'))).toBe('2d');
    expect(waitOf('1w')).toEqual({ kind: 'wait', settings: { minutes: 10_080 } });
    expect(waitIdOf({ kind: 'wait', settings: { minutes: 90 } })).toBeUndefined();
    expect(
      waitIdOf({ kind: 'wait', settings: { until: '2026-12-01T09:00:00.000Z' } }),
    ).toBeUndefined();
    expect(waitIdOf(alert)).toBeUndefined();
  });

  it('says a length in the biggest whole unit', () => {
    expect(durationOf(10_080)).toEqual({ n: 1, unit: 'week' });
    expect(durationOf(2_880)).toEqual({ n: 2, unit: 'day' });
    expect(durationOf(120)).toEqual({ n: 2, unit: 'hour' });
    expect(durationOf(45)).toEqual({ n: 45, unit: 'minute' });
  });

  it('finds which message a send carries, and changes it keeping its channel and topic', () => {
    const step = send('Welcome', 'Hi.');
    expect(messageIdOf(step, messages)).toBe('welcome');
    expect(messageIdOf(send('Mine', 'Hi.'), messages)).toBeUndefined();
    expect(messageIdOf(alert, messages)).toBeUndefined();
    const changed = withMessage(step, { id: 'thanks', subject: 'Thanks', body: 'Thank you.' });
    expect(changed).toEqual(send('Thanks', 'Thank you.'));
    expect(withMessage(alert, { id: 'thanks', subject: 'x', body: 'y' })).toBe(alert);
  });

  it('chooses what starts a flow, and when two flows start from the same thing', () => {
    expect(startOf({ kind: 'manual' })).toBe('manual');
    expect(startOf({ kind: 'event', event: 'signed_up' })).toBe('signed_up');
    expect(startOf({ kind: 'time', at: '09:00', when: { kind: 'weekly', day: 'mon' } })).toBe(
      'time',
    );
    expect(triggerFor('manual')).toEqual({ kind: 'manual' });
    expect(triggerFor('signed_up')).toEqual({ kind: 'event', event: 'signed_up' });
    const joins = triggerFor('signed_up');
    expect(sameStart(joins, triggerFor('signed_up'))).toBe(true);
    expect(sameStart(joins, triggerFor('trial_ended'))).toBe(false);
    expect(sameStart(joins, { kind: 'manual' })).toBe(false);
    expect(sameStart({ kind: 'manual' }, { kind: 'manual' })).toBe(true);
  });

  it('moves, removes and puts back, as new lists', () => {
    const steps = [send('A', 'a'), alert, waitOf('1d')];
    expect(moved(steps, 1, -1).map((s) => s.kind)).toEqual(['alert', 'send', 'wait']);
    expect(moved(steps, 1, 1).map((s) => s.kind)).toEqual(['send', 'wait', 'alert']);
    // The first cannot go up and the last cannot go down: the list as it was, and not the same one.
    expect(moved(steps, 0, -1)).toEqual(steps);
    expect(moved(steps, 2, 1)).toEqual(steps);
    expect(moved(steps, 0, -1)).not.toBe(steps);
    expect(without(steps, 1).map((s) => s.kind)).toEqual(['send', 'wait']);
    // A flow keeps at least one step.
    expect(without([alert], 0)).toEqual([alert]);
    expect(restored(without(steps, 1), 1, alert)).toEqual(steps);
  });

  it('reads stored steps as the steps they were written as', () => {
    expect(stepsOf([{ kind: 'alert', settings: { text: 'Look' } }])).toEqual([alert]);
  });
});
