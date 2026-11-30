// What a template's words do (C-069), as plain functions: which variables they name, how each would
// fill, what holds a send, and the words with the values put in. No server. Made-up values only.
import { describe, expect, it } from 'vitest';
import {
  fill,
  firstNameOf,
  heldBy,
  sampleValues,
  sourceOf,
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

  it('says where a variable comes from, and nothing for a name that is not one', () => {
    expect(sourceOf('first name')).toBe('person');
    expect(sourceOf('order total')).toBe('event');
    expect(sourceOf('product')).toBe('business');
    expect(sourceOf('nickname')).toBeUndefined();
    // Not a way into the object's own properties.
    expect(sourceOf('constructor')).toBeUndefined();
  });

  it('says how each variable would fill: with a value, with none, or that it is not a variable', () => {
    const rows = variableRows(['Hi {first name}, {plan name} {nickname}'], {
      'first name': 'Dana',
    });
    expect(rows).toEqual([
      { name: 'first name', state: 'filled', value: 'Dana', source: 'person' },
      { name: 'plan name', state: 'empty', value: '', source: 'person' },
      { name: 'nickname', state: 'unknown', value: '', source: undefined },
    ]);
  });

  it('puts the values in, takes the owner’s word for an empty one, and leaves the rest as written', () => {
    const values = { 'first name': 'Dana', 'plan name': '' };
    expect(fill('Hi {first name}, {plan name}.', values)).toBe('Hi Dana, {plan name}.');
    expect(fill('Hi {first name}, {plan name}.', values, '  your plan ')).toBe(
      'Hi Dana, your plan.',
    );
    expect(fill('{nickname} {code}', { code: '1' }, 'x')).toBe('{nickname} 1');
  });

  it('names what would hold a send: a name that is no variable, or an empty one with no word to use', () => {
    const texts = ['Hi {first name}', '{plan name}'];
    expect(heldBy(texts, { 'first name': 'Dana' })).toEqual({ name: 'plan name', state: 'empty' });
    expect(heldBy(texts, { 'first name': 'Dana' }, 'the plan')).toBeUndefined();
    expect(heldBy(['{nickname}'], {}, 'word')).toEqual({ name: 'nickname', state: 'unknown' });
    expect(heldBy(['Hello'], {})).toBeUndefined();
  });

  it('fills a preview with a made-up person, and with the business’s own name when it is known', () => {
    expect(sampleValues()).toMatchObject({ 'first name': 'Dana', 'plan name': '' });
    expect(sampleValues('Lumen Notes').product).toBe('Lumen Notes');
    expect(sampleValues().product).toBe('Your business');
  });

  it('takes a first name from the first word of a name, and none from no name', () => {
    expect(firstNameOf(' Dana  Ruiz ')).toBe('Dana');
    expect(firstNameOf('')).toBe('');
    expect(firstNameOf(null)).toBe('');
    expect(firstNameOf(undefined)).toBe('');
  });
});
