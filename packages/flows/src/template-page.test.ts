// What a template's words do (C-069, C-135), as plain functions: which variables they name, how each
// would fill and from where, what holds a send, and the words with the values put in. No server.
// Made-up values only.
import { describe, expect, it } from 'vitest';
import {
  fill,
  firstNameOf,
  heldBy,
  isVariableName,
  keptFallbacks,
  keyOf,
  knownFrom,
  personFields,
  sampleKnown,
  variableRows,
  variablesIn,
} from './template-page.ts';

describe('what a template’s words do', () => {
  it('finds the variables in the words, once each and in order, trimmed', () => {
    expect(variablesIn('Hi {first name}', 'Pay {order total} to {product}. {first name}')).toEqual([
      'first name',
      'order total',
      'product',
    ]);
    expect(variablesIn('No variables here', '{ code }')).toEqual(['code']);
  });

  it('takes any name of letters, digits and spaces up to 40 as a variable, and nothing else', () => {
    expect(isVariableName('plan')).toBe(true);
    expect(isVariableName('Order total 2')).toBe(true);
    expect(isVariableName('order-total')).toBe(false);
    expect(isVariableName('a'.repeat(41))).toBe(false);
    expect(isVariableName('')).toBe(false);
    // A space reads an underscore, and case and extra spaces don't count.
    expect(keyOf(' Order   Total ')).toBe('order total');
    expect(keyOf('order_total')).toBe('order total');
  });

  it('fills from the run’s data first, then the person, then the business', () => {
    const known = knownFrom({
      data: { order_total: '$24.00', seats: 4, trial: true, 'first name': 'Pri', empty: '' },
      person: personFields({ name: 'Priya Nair', email: 'priya.nair@example.com' }),
      product: 'Lumen Notes',
    });
    expect(known.get('order total')).toEqual({ value: '$24.00', source: 'event' });
    // A number keeps its digits, yes or no its word; an empty value is none.
    expect(known.get('seats')?.value).toBe('4');
    expect(known.get('trial')?.value).toBe('yes');
    expect(known.has('empty')).toBe(false);
    // What the event carries wins over the person's record.
    expect(known.get('first name')).toEqual({ value: 'Pri', source: 'event' });
    expect(known.get('last name')).toEqual({ value: 'Nair', source: 'person' });
    expect(known.get('full name')?.value).toBe('Priya Nair');
    expect(known.get('email')?.value).toBe('priya.nair@example.com');
    expect(known.get('product')).toEqual({ value: 'Lumen Notes', source: 'business' });
  });

  it('says how each variable would fill, with her fallback for it, or that it can’t be one', () => {
    const known = knownFrom({ person: { 'first name': 'Dana' } });
    const rows = variableRows(['Hi {first name}, {plan} {order-total}'], known, {
      plan: ' the plan ',
    });
    expect(rows).toEqual([
      { name: 'first name', state: 'filled', value: 'Dana', source: 'person', fallback: '' },
      { name: 'plan', state: 'empty', value: '', source: undefined, fallback: 'the plan' },
      { name: 'order-total', state: 'unknown', value: '', source: undefined, fallback: '' },
    ]);
  });

  it('puts the values in, takes each variable’s own fallback, and leaves the rest as written', () => {
    const known = knownFrom({ person: { 'first name': 'Dana' } });
    expect(fill('Hi {first name}, {plan}.', known)).toBe('Hi Dana, {plan}.');
    expect(fill('Hi {first name}, {plan}.', known, { Plan: 'your plan' })).toBe(
      'Hi Dana, your plan.',
    );
    // A fallback is for its own variable only; `otherwise` fills any other.
    expect(fill('{plan} {seats}', known, { plan: 'Pro' })).toBe('Pro {seats}');
    expect(fill('{plan} {seats}', known, { plan: 'Pro' }, 'some')).toBe('Pro some');
    expect(fill('{order-total}', known, {}, 'x')).toBe('{order-total}');
  });

  it('names what would hold a send: a name that can’t be a variable, or an empty one with no fallback', () => {
    const known = knownFrom({ person: { 'first name': 'Dana' } });
    const texts = ['Hi {first name}', '{plan}'];
    expect(heldBy(texts, known)).toEqual({ name: 'plan', state: 'empty' });
    expect(heldBy(texts, known, { plan: 'Pro' })).toBeUndefined();
    // Another variable's fallback doesn't count.
    expect(heldBy(texts, known, { 'first name': 'there' })).toEqual({
      name: 'plan',
      state: 'empty',
    });
    expect(heldBy(['{order-total}'], known)).toEqual({ name: 'order-total', state: 'unknown' });
    expect(heldBy(['Hello'], known)).toBeUndefined();
  });

  it('keeps only the fallbacks of the variables the words use, trimmed and not empty', () => {
    expect(
      keptFallbacks(['Hi {First Name}', '{plan}'], {
        'first name': ' there ',
        plan: '  ',
        gone: 'x',
      }),
    ).toEqual({ 'First Name': 'there' });
  });

  it('fills a test send with a made-up person, and with the business’s own name when it is known', () => {
    expect(sampleKnown().get('first name')?.value).toBe('Dana');
    expect(sampleKnown().has('plan name')).toBe(false);
    expect(sampleKnown('Lumen Notes').get('product')?.value).toBe('Lumen Notes');
    expect(sampleKnown().get('product')?.value).toBe('Your business');
    // Each says where it comes from as a real one would.
    expect(sampleKnown().get('first name')?.source).toBe('person');
    expect(sampleKnown().get('product')?.source).toBe('business');
    expect(sampleKnown().get('order total')?.source).toBe('event');
  });

  it('takes a first name from the first word of a name, and none from no name', () => {
    expect(firstNameOf(' Dana  Ruiz ')).toBe('Dana');
    expect(firstNameOf('')).toBe('');
    expect(firstNameOf(null)).toBe('');
    expect(firstNameOf(undefined)).toBe('');
    expect(personFields({ name: null })).toMatchObject({ 'first name': '', 'last name': '' });
  });
});
