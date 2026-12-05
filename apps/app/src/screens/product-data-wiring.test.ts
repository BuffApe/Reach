// What the screens build from Reach's real answers (C-135): her product's events and what each carried,
// the flows each starts, the emails that wait, a template's variables, the picker and the held words.
import { createI18n } from '@buffcore/i18n';
import { describe, expect, it } from 'vitest';
import en from '../i18n/en.ts';
import es from '../i18n/es.json' with { type: 'json' };
import {
  exampleFor,
  knownOf,
  type ProductEvent,
  pickerOf,
  previewEvent,
  startsOf,
  variablesFor,
  type Waiting,
  waitsOf,
  words,
} from './product-data.ts';
import { heldWords, waitingFor } from './template-held.ts';

const t = createI18n({ catalogs: [{ en, es }], locale: 'en' }).forLocale('en');
const w = { t, locale: 'en' };

const event = (over: Partial<ProductEvent> & { id: string; name: string }): ProductEvent => ({
  who: 'Priya Nair',
  email: 'priya@example.com',
  said: null,
  test: false,
  at: '2026-12-01T10:00:00.000Z',
  properties: {},
  origin: 'product',
  ...over,
});
const upgraded = event({ id: 'e1', name: 'upgraded', properties: { plan: 'Pro', seats: 3 } });
const paid = event({
  id: 'e2',
  name: 'order_paid',
  who: 'Dana Kim',
  email: 'dana@example.com',
  properties: { order_total: '$24.00' },
});
const test = event({ id: 't1', name: 'test_event', who: null, test: true, properties: {} });
const list = [test, upgraded, paid];
const waiting: Waiting = {
  run: 'r1',
  flow: { id: 'f1', name: 'Thanks for upgrading' },
  event: 'e1',
  person: 'p1',
  template: { id: 'tpl', name: 'Thanks for upgrading' },
  name: 'coupon',
  at: '2026-12-01T10:00:05.000Z',
};

describe('her product’s events', () => {
  it('says an event’s name in words, and finds the newest of a kind, never a test', () => {
    expect(words('order_paid')).toBe('order paid');
    expect(exampleFor(list, 'upgraded')).toBe(upgraded);
    expect(exampleFor(list, 'test_event')).toBeUndefined();
    expect(exampleFor(list, undefined)).toBeUndefined();
  });

  it('previews from the event that starts it, else one that carries a variable, else the newest', () => {
    expect(previewEvent(list, ['Hi'], 'order_paid')).toBe(paid);
    expect(previewEvent(list, ['You paid {order total}'])).toBe(paid);
    expect(previewEvent(list, ['Hi'])).toBe(upgraded);
    expect(previewEvent([test], ['Hi'])).toBeUndefined();
  });

  it('knows what an event carried, whose it was and her business; a made-up one without', () => {
    const known = knownOf(paid, 'Lumen Notes');
    expect(known.get('order total')).toEqual({ value: '$24.00', source: 'event' });
    expect(known.get('first name')).toEqual({ value: 'Dana', source: 'person' });
    expect(known.get('product')).toEqual({ value: 'Lumen Notes', source: 'business' });
    expect(knownOf(undefined, '').get('product')?.value).toBe('Your business');
    expect(knownOf(undefined, 'Lumen Notes').get('first name')?.source).toBe('person');
  });

  it('says what each event starts, only the flows that are on', () => {
    const flows = [
      { id: 'f1', name: 'Thanks for upgrading', event: 'upgraded', on: true },
      { id: 'f2', name: 'Old thanks', event: 'upgraded', on: false },
      { id: 'f3', name: 'By hand', on: true },
    ];
    expect(startsOf(list, flows)).toEqual([
      { event: 'upgraded', flows: ['Thanks for upgrading'], flow: 'f1' },
      { event: 'order paid', flows: [] },
    ]);
  });

  it('says which email an event started waits, and for what', () => {
    expect(waitsOf(w, upgraded, [waiting])).toEqual({
      text: t('app.events.waits', { template: 'Thanks for upgrading', name: 'coupon' }),
      template: 'tpl',
    });
    expect(waitsOf(w, paid, [waiting])).toBeUndefined();
    expect(waitsOf(w, upgraded, [{ ...waiting, template: null }])).toBeUndefined();
  });
});

describe('a template’s variables', () => {
  const texts = ['Your {plan} plan, {first name}', 'Use {coupon} at {product}. {nick-name}'];

  it('fills each from the event, the person or her business, with its fallback, and says where from', () => {
    const rows = variablesFor(w, texts, { coupon: 'THANKS' }, knownOf(upgraded, 'Lumen'), list);
    expect(rows.map((r) => [r.name, r.state, r.value])).toEqual([
      ['plan', 'filled', 'Pro'],
      ['first name', 'filled', 'Priya'],
      ['coupon', 'filled', 'THANKS'],
      ['product', 'filled', 'Lumen'],
      ['nick-name', 'unknown', ''],
    ]);
    const source = t('app.tpl.source.event');
    expect(rows[0]?.source).toBe(t('app.tpl.var.line', { source, example: 'Pro' }));
    expect(rows[1]?.source).toBe(
      t('app.tpl.var.line', { source: t('app.tpl.source.person'), example: 'Priya' }),
    );
    // A fallback holds nothing; it is said as its value, with no example of its own.
    expect(rows[2]?.source).toBeUndefined();
    expect(rows[4]?.source).toBeUndefined();
  });

  it('names the event that starts it as where a property comes from, and waits with neither', () => {
    const rows = variablesFor(
      w,
      ['{plan} {seats} {coupon}'],
      {},
      knownOf(undefined, ''),
      list,
      'upgraded',
    );
    const from = t('app.tpl.source.product', { event: 'upgraded' });
    expect(rows.map((r) => [r.name, r.state, r.source])).toEqual([
      ['plan', 'empty', from],
      ['seats', 'empty', from],
      ['coupon', 'empty', undefined],
    ]);
  });
});

describe('the picker', () => {
  it('offers the person, what her product sent, and her business', () => {
    const groups = pickerOf(w, list, 'Lumen Notes');
    expect(groups.map((g) => g.id)).toEqual(['person', 'product', 'business']);
    expect(groups[0]?.items[0]).toEqual({ name: 'first name', example: 'Priya' });
    expect(groups[1]?.items.map((x) => x.name)).toEqual(['plan', 'seats', 'order total']);
    expect(groups[2]?.items).toEqual([{ name: 'product', example: 'Lumen Notes' }]);
    expect(pickerOf(w, [], '')[0]?.items[0]).toEqual({ name: 'first name', example: '' });
  });

  it('puts what the starting event carries first, and says the others aren’t sent by it', () => {
    const groups = pickerOf(w, list, 'Lumen Notes', 'upgraded');
    expect(groups.map((g) => g.id)).toEqual(['start', 'person', 'business', 'product']);
    expect(groups[0]).toMatchObject({
      label: t('app.starts.product', { event: 'upgraded' }),
      items: [{ name: 'plan' }, { name: 'seats' }],
    });
    expect(groups[3]).toMatchObject({
      note: t('app.tpl.picker.notSent'),
      items: [{ name: 'order total' }],
    });
    // A start that carried nothing yet leaves the picker as it is.
    expect(pickerOf(w, list, 'Lumen Notes', 'signed_up').map((g) => g.id)).toEqual([
      'person',
      'product',
      'business',
    ]);
  });
});

describe('an email that waits', () => {
  it('finds the newest of a template that waits, with the event that started it', () => {
    expect(waitingFor('tpl', [waiting], list)).toEqual({ held: waiting, event: upgraded });
    expect(waitingFor('other', [waiting], list)).toBeUndefined();
    expect(waitingFor(undefined, [waiting], list)).toBeUndefined();
  });

  it('says it waits, whose event it was and when, and what saving does', () => {
    const found = waitingFor('tpl', [waiting], list);
    if (!found) throw new Error('nothing waits');
    const said = heldWords(t, 'en', found, 'Thanks for upgrading');
    expect(said.heldTitle).toBe(t('app.tpl.held.waits'));
    expect(said.heldText).toContain('Priya Nair');
    expect(said.heldText).toContain('coupon');
    expect(said.saveNote).toBe(
      t('app.tpl.saveNote.waitingFor', {
        flows: 'Thanks for upgrading',
        who: 'Priya Nair',
        name: 'coupon',
      }),
    );
    // Its event gone from the last ones, it says when it waited.
    const alone = heldWords(t, 'en', { held: waiting, event: undefined }, 'Thanks');
    expect(alone.heldText).toContain('coupon');
  });
});
