import { createI18n } from '@buffcore/i18n';
import type { Step } from 'flows-extension/recipe-page';
import { describe, expect, it, vi } from 'vitest';
import en from '../i18n/en.ts';
import es from '../i18n/es.json' with { type: 'json' };
import {
  type Choices,
  eventWords,
  lengthWords,
  stepRows,
  stepTitle,
  whenTitle,
} from './flow-rows.ts';
import { agoWords, emailCost } from './flows-words.ts';

const t = createI18n({ catalogs: [{ en, es }], locale: 'en' }).forLocale('en');
const choices: Choices = {
  events: [{ id: 'signed_up', name: 'Someone joins' }],
  messages: [{ id: 'welcome', subject: 'Welcome', body: 'Hi.\nSecond line.' }],
  templates: [
    { id: 'tpl-mail', name: 'Receipt', purpose: 'transactional', channel: 'email', opening: 'Hi.' },
    { id: 'tpl-text', name: 'Code', purpose: 'support', channel: 'text', opening: 'Your code' },
  ],
};
const send = (body: string): Step => ({
  kind: 'send',
  settings: { channel: 'text', topic: 'updates', transactional: true, subject: 'Hello', body },
});

describe('what a step says', () => {
  it('names an event in her words, or the product’s own name without its underscores', () => {
    expect(eventWords(choices, 'signed_up')).toBe('Someone joins');
    expect(eventWords(choices, 'order_shipped')).toBe('order shipped');
  });

  it('says what starts a flow: an event, by hand, or a time', () => {
    expect(whenTitle(t, choices, { kind: 'event', event: 'signed_up' })).toBe('Someone joins');
    expect(whenTitle(t, choices, { kind: 'manual' })).toBe('You or your product start it');
    expect(
      whenTitle(t, choices, { kind: 'time', at: '09:00', when: { kind: 'weekly', day: 'mon' } }),
    ).toBe('At a set time');
  });

  it('says a length in her language', () => {
    expect(lengthWords('en', 2880)).toBe('2 days');
    expect(lengthWords('en', 10_080)).toBe('1 week');
    expect(lengthWords('es', 120)).toBe('2 horas');
  });

  it('says each kind of step', () => {
    const title = (step: Step) => stepTitle(t, 'en', choices, step);
    expect(title({ kind: 'wait', settings: { minutes: 1440 } })).toBe('Wait 1 day');
    expect(title({ kind: 'wait', settings: { until: '2026-12-01T09:00:00.000Z' } })).toMatch(
      /^Wait until Dec 1, 2026$/,
    );
    expect(title({ kind: 'wait', settings: { event: 'signed_up' } })).toBe(
      'Wait for: Someone joins',
    );
    expect(title(send('Hi'))).toBe('Send "Hello"');
    expect(
      title({
        kind: 'decide',
        settings: { when: { tag: 'beta' }, ifMatch: 'go', otherwise: 'end' },
      }),
    ).toBe('Check a rule, then go on or stop');
    expect(title({ kind: 'tag', settings: { tag: 'beta' } })).toBe('Tag them "beta"');
    expect(title({ kind: 'update', settings: { field: 'zone', value: 'Asia/Tokyo' } })).toBe(
      'Change their time zone to Asia/Tokyo',
    );
    expect(title({ kind: 'update', settings: { field: 'name', value: 'Ana' } })).toBe(
      'Change their name to Ana',
    );
    expect(title({ kind: 'alert', settings: { text: 'Look' } })).toBe('Tell the team');
  });
});

describe('the rows of a recipe', () => {
  const rows = (steps: Step[], trigger: Parameters<typeof stepRows>[0]['trigger']) => {
    const onSet = vi.fn();
    return {
      onSet,
      rows: stepRows({ t, locale: 'en', choices, trigger, steps, onSet }),
    };
  };

  it('has what starts it first, and a row for each step with its own words and settings', () => {
    const steps: Step[] = [
      { kind: 'wait', settings: { minutes: 4320 } },
      {
        kind: 'send',
        settings: { ...send('Hi.\nSecond line.').settings, channel: 'email' } as never,
      },
      { kind: 'alert', settings: { text: 'Look' } },
      { kind: 'decide', settings: { when: { tag: 'x' }, ifMatch: 'go', otherwise: 'go' } },
      { kind: 'wait', settings: { event: 'paid' } },
    ];
    const { rows: built, onSet } = rows(steps, { kind: 'event', event: 'signed_up' });
    expect(built.map((r) => [r.id, r.kind])).toEqual([
      ['when', 'when'],
      ['step-0', 'do'],
      ['step-1', 'do'],
      ['step-2', 'do'],
      ['step-3', 'decide'],
      ['step-4', 'do'],
    ]);
    expect(built[0]).toMatchObject({ title: 'Someone joins' });
    // The wait offers its lengths, with the one it has chosen; the email its messages; the alert nothing.
    expect(built[1]?.settings[0]).toMatchObject({ id: 'wait', selected: '3d' });
    // A send step's whole email, for the recipe to show its opening with its variables as chips.
    expect(built[2]).toMatchObject({ body: 'Hi.\nSecond line.', detail: 'By Email' });
    // Her templates first, then the emails Reach wrote under their own head (C-135).
    expect(built[2]?.settings[0]).toMatchObject({
      id: 'template',
      label: 'Your templates',
      rows: true,
      options: [{ id: 'tpl-mail', label: 'Receipt' }],
      selected: '',
      more: { label: 'Written by Reach', options: [{ id: 'welcome', label: 'Welcome' }] },
    });
    built[2]?.settings[0]?.onSelect('tpl-mail');
    expect(onSet).toHaveBeenLastCalledWith('step-1', 'template', 'tpl-mail');
    expect(built[3]).toMatchObject({ detail: 'Look', settings: [] });
    expect(built[4]?.detail).toBeUndefined();
    expect(built[5]?.settings).toEqual([]);
    built[1]?.settings[0]?.onSelect('1d');
    expect(onSet).toHaveBeenLastCalledWith('step-0', 'wait', '1d');
    // What starts it can be changed to another event, or to by hand.
    const start = built[0]?.settings[0];
    expect(start?.options.map((o) => o.id)).toEqual(['manual', 'signed_up']);
    expect(start?.selected).toBe('signed_up');
    start?.onSelect('manual');
    expect(onSet).toHaveBeenLastCalledWith('when', 'start', 'manual');
  });

  it('says only how a send goes when it uses a template it does not know, which has no words of its own', () => {
    const { rows: built } = rows(
      [
        {
          kind: 'send',
          settings: {
            channel: 'email',
            transactional: false,
            subject: '',
            template: 'tpl-1',
          } as never,
        },
      ],
      { kind: 'manual' },
    );
    expect(built[1]).toMatchObject({ detail: 'By Email' });
    expect(built[1]?.body).toBeUndefined();
  });

  it('names one of her templates a send uses, shows the start of its words, and has it chosen (C-135)', () => {
    const { rows: built } = rows(
      [
        {
          kind: 'send',
          settings: { channel: 'email', transactional: true, subject: '', template: 'tpl-mail' },
        } as Step,
      ],
      { kind: 'manual' },
    );
    expect(built[1]).toMatchObject({ title: 'Send "Receipt"', body: 'Hi.', detail: 'By Email' });
    expect(built[1]?.settings[0]).toMatchObject({ selected: 'tpl-mail' });
  });

  it('keeps a time as it is, a wait of another length unchosen, and an email whole', () => {
    const long = 'x'.repeat(120);
    const { rows: built } = rows([{ kind: 'wait', settings: { minutes: 90 } }, send(long)], {
      kind: 'time',
      at: '09:00',
      when: { kind: 'weekly', day: 'mon' },
    });
    expect(built[0]?.settings).toEqual([]);
    expect(built[1]?.settings[0]).toMatchObject({ selected: '' });
    expect(built[2]?.body).toBe(long);
    expect(rows([], { kind: 'manual' }).rows).toHaveLength(1);
  });
});

describe('words about time and money', () => {
  const now = new Date('2026-11-20T12:00:00Z').getTime();
  it('says how long ago, in minutes, hours or days', () => {
    expect(agoWords('en', '2026-11-20T11:54:00Z', now)).toBe('6 minutes ago');
    expect(agoWords('en', '2026-11-20T09:00:00Z', now)).toBe('3 hours ago');
    expect(agoWords('en', '2026-11-17T12:00:00Z', now)).toBe('3 days ago');
    // A time in the future is now, not a negative length.
    expect(agoWords('en', '2026-11-20T12:30:00Z', now)).toBe('this minute');
  });

  it('says what emails cost, with the markup, in her language', () => {
    expect(emailCost('en', 0)).toBe('$0.00');
    expect(emailCost('en', 14)).toBe('$0.0017');
    expect(emailCost('es', 14)).toMatch(/0,0017/);
  });
});
