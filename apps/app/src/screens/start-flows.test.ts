import { createI18n } from '@buffcore/i18n';
import { describe, expect, it, vi } from 'vitest';
import en from '../i18n/en.ts';
import es from '../i18n/es.json' with { type: 'json' };
import { startRowWords, startSetting, startSource } from './flow-starts.ts';
import { agoText, amountText, paymentsOf } from './stripe-payments.ts';
import { previewFromOf } from './template-notes.ts';
import { welcomeLine } from './welcome-line.ts';

// Waitlist and payments start flows (C-136): what the start picker, the Stripe page and the waitlist's
// welcome say, from what Reach has. Made-up people only.
const i18n = createI18n({ catalogs: [{ en, es }], locale: 'en' });
const t = i18n.forLocale('en');
const NOW = Date.parse('2026-12-03T12:00:00.000Z');

const flow = (name: string, event: string, from: string | undefined, state = 'on') =>
  ({
    id: name,
    name,
    state,
    trigger: { kind: 'event', event, ...(from ? { from } : {}) },
  }) as never;

describe('the start picker', () => {
  const input = (stripe: 'on' | 'off' | 'unreadable') => ({
    stripe,
    onConnectStripe: vi.fn(),
    events: ['setup_done'],
  });

  it('groups her waitlist and by hand, Stripe, and her product’s events, the chosen one in ink', () => {
    const onSelect = vi.fn();
    const s = startSetting(
      t,
      'en',
      { kind: 'event', event: 'order_paid', from: 'stripe' },
      input('on'),
      onSelect,
    );
    expect(s.selected).toBe('stripe:order_paid');
    expect(s.groups.map((g) => [g.label, g.options.map((o) => o.label)])).toEqual([
      [
        'Your list and waitlist',
        ['When someone joins your waitlist', 'You or your product start it'],
      ],
      [
        'From Stripe',
        ['When Stripe says they paid', 'When a trial ends', 'When a subscription ends'],
      ],
      ['From your product', ['When your product sends setup_done']],
    ]);
    expect(s.groups[1]?.options[0]?.sub).toBe('From Stripe, every 5 minutes');
    expect(s.groups[1]?.connect).toBeUndefined();
    expect(s.groups[0]?.options[1]?.sub).toBeUndefined();
    expect(s.brings).toBe('Brings plan and order total to this flow’s emails.');
    s.onSelect('manual');
    expect(onSelect).toHaveBeenCalledWith('manual');
  });

  it('says Stripe isn’t connected, or can’t be read, with the way to fix it', () => {
    const off = input('off');
    const s = startSetting(t, 'en', { kind: 'manual' }, off, vi.fn());
    expect(s.brings).toBeUndefined();
    expect(s.groups[1]?.options[0]?.sub).toBe('Stripe isn’t connected');
    expect(s.groups[1]?.connect?.label).toEqual(expect.any(String));
    s.groups[1]?.connect?.onPress();
    expect(off.onConnectStripe).toHaveBeenCalled();
    const refused = startSetting(t, 'en', { kind: 'manual' }, input('unreadable'), vi.fn());
    expect(refused.groups[1]?.options[0]?.sub).toBe('Reach can’t read Stripe’s payments now');
    expect(refused.groups[1]?.connect?.label).toBe('Reconnect Stripe');
  });

  it('keeps a flow’s own event among her product’s, once', () => {
    const s = startSetting(
      t,
      'en',
      { kind: 'event', event: 'renewed' },
      { ...input('on'), events: ['renewed', 'setup_done'] },
      vi.fn(),
    );
    expect(s.groups[2]?.options.map((o) => o.id)).toEqual(['renewed', 'setup_done']);
    expect(s.groups[2]?.options[0]?.sub).toBe('From your product, as it happens');
  });

  it('says the first step’s start and where it comes from', () => {
    expect(startRowWords(t, { kind: 'event', event: 'waitlist_joined', from: 'waitlist' })).toEqual(
      {
        title: 'Someone joins your waitlist',
        detail: 'From your waitlist, once they confirm',
      },
    );
    expect(startRowWords(t, { kind: 'event', event: 'order_paid', from: 'stripe' })).toEqual({
      title: 'Stripe says they paid',
      detail: 'From Stripe, checked every 5 minutes',
    });
    expect(startRowWords(t, { kind: 'event', event: 'setup_done' })?.title).toBe(
      'Your product sends setup_done',
    );
    expect(startRowWords(t, { kind: 'manual' })).toBeNull();
  });

  it('says where a flow’s people come from, and when Stripe can’t bring them', () => {
    expect(startSource(t, { kind: 'event', event: 'setup_done' }, 'on')).toBeNull();
    expect(startSource(t, { kind: 'manual' }, 'on')).toBeNull();
    expect(
      startSource(t, { kind: 'event', event: 'waitlist_joined', from: 'waitlist' }, 'off'),
    ).toEqual({ source: 'From your waitlist, once they confirm their place', connected: true });
    const paid = { kind: 'event', event: 'order_paid', from: 'stripe' } as const;
    expect(startSource(t, paid, 'on')).toMatchObject({ connected: true });
    expect(startSource(t, paid, 'off')).toMatchObject({
      connected: false,
      notConnected: { title: 'Stripe isn’t connected' },
      sourcePath: '/people/import/stripe',
    });
    expect(startSource(t, paid, 'unreadable')).toMatchObject({
      notConnected: {
        title: 'Reach can’t read payments from this connection',
        action: 'Reconnect Stripe',
      },
    });
  });
});

describe('payments start your flows, on the Stripe page', () => {
  it('formats an amount in its own currency, and how long ago', () => {
    expect(amountText(2400, 'USD', 'en')).toBe('$24.00');
    expect(amountText(500, 'JPY', 'en')).toBe('¥500');
    expect(agoText('2026-12-03T11:57:00.000Z', NOW, 'en')).toBe('3 minutes ago');
    expect(agoText('2026-12-03T09:00:00.000Z', NOW, 'en')).toBe('3 hours ago');
    expect(agoText('2026-12-01T12:00:00.000Z', NOW, 'en')).toBe('2 days ago');
  });

  it('names the flows that are on that each starts, and the last payment read', () => {
    const flows = [
      flow('Thank you', 'order_paid', 'stripe'),
      flow('Receipt', 'order_paid', 'stripe'),
      flow('Paused one', 'trial_ended', 'stripe', 'paused'),
      flow('Product paid', 'order_paid', undefined),
    ];
    const last = {
      plan: 'Pro',
      amount: 2400,
      currency: 'USD',
      who: 'Iris Novak',
      at: '2026-12-03T11:57:00.000Z',
    };
    const props = paymentsOf(
      { t, locale: 'en', now: NOW },
      { state: 'reading', last, readAt: '2026-12-03T11:58:00.000Z' },
      flows,
      vi.fn(),
    );
    expect(props.state).toBe('reading');
    expect(props.listens.map((l) => [l.label, l.starts])).toEqual([
      ['A payment', expect.stringMatching(/^Starts .*Thank you.* and .*Receipt/)],
      ['A trial ends', 'Starts nothing yet'],
      ['A subscription ends', 'Starts nothing yet'],
    ]);
    // The catalog keeps "·" off a line's start with a no-break space.
    expect(props.last?.text.replace(/\s/g, ' ')).toBe('Pro · $24.00 from Iris Novak');
    expect(props.last?.when).toBe('3 minutes ago');
    const none = paymentsOf(
      { t, locale: 'en', now: NOW },
      { state: 'reading', last: null, readAt: null },
      [],
      vi.fn(),
    );
    expect(none.last).toBeUndefined();
  });

  it('offers Reconnect when Stripe won’t list payments', () => {
    const onReconnect = vi.fn();
    const props = paymentsOf(
      { t, locale: 'en', now: NOW },
      { state: 'unreadable', last: null, readAt: null },
      [],
      onReconnect,
    );
    expect(props).toMatchObject({ state: 'unreadable', onReconnect });
  });
});

describe('whose event a template’s preview reads', () => {
  const at = '2026-12-03T16:18:00.000Z';
  const time = new Intl.DateTimeFormat('en', { timeStyle: 'short' }).format(Date.parse(at));
  const example = (origin: string, name: string) =>
    ({ id: 'e', name, who: 'Priya', origin, at, properties: {}, test: false }) as never;

  it('says her waitlist’s join and Stripe’s payment as what they are', () => {
    expect(previewFromOf(t, 'en', example('waitlist', 'waitlist_joined'))).toBe(
      `Filled in from Priya joining your waitlist at ${time}.`,
    );
    expect(previewFromOf(t, 'en', example('stripe', 'order_paid'))).toBe(
      `Filled in from Priya’s payment in Stripe at ${time}.`,
    );
    expect(previewFromOf(t, 'en', example('product', 'upgraded'))).toContain('upgraded');
  });
});

describe('the waitlist’s welcome, in one line', () => {
  const list = (welcome: object | null) => ({ welcome }) as never;

  it('says it isn’t made, is off, or whom it welcomed', () => {
    expect(welcomeLine(t, 'en', list(null))).toBe(
      'Greet each person by their first name, with their place in line, as soon as they confirm.',
    );
    expect(welcomeLine(t, 'en', list({ flow: 'f', on: false, sent: 0, last: null }))).toBe(
      'Your welcome is off, so nobody who joins gets it until you turn it on.',
    );
    expect(welcomeLine(t, 'en', list({ flow: 'f', on: true, sent: 0, last: null }))).toBe(
      'On. Nobody has joined since, so nobody has had it yet.',
    );
    expect(
      welcomeLine(
        t,
        'en',
        list({ flow: 'f', on: true, sent: 1, last: { name: 'Priya', place: 1204 } }),
      ),
    ).toBe('On. Priya welcomed at #1,204.');
    expect(welcomeLine(t, 'en', list({ flow: 'f', on: true, sent: 3, last: null }))).toBe(
      'On. 3 people welcomed, each with their place in line.',
    );
  });
});
