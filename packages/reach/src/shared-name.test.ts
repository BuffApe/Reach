import { describe, expect, it } from 'vitest';
import { addressName, MAX_NAME, numbered, slug } from './shared-name.ts';

describe('the name before the @ on the shared domain', () => {
  it('is lowercase letters and digits joined by single hyphens', () => {
    expect(slug('Lumen Notes')).toBe('lumen-notes');
    expect(slug('  Lumen   &  Notes!! ')).toBe('lumen-notes');
    expect(slug('Studio 54 -- Café')).toBe('studio-54-cafe');
    expect(slug('--a--b--')).toBe('a-b');
  });

  it('drops accents instead of turning them into hyphens', () => {
    expect(slug('Panadería Año Nuevo')).toBe('panaderia-ano-nuevo');
    expect(slug('Crème Brûlée')).toBe('creme-brulee');
  });

  it('is at most 40 characters and never ends in a hyphen', () => {
    const long = slug('The Very Long Name Of A Business That Goes On And On');
    expect(long.length).toBeLessThanOrEqual(MAX_NAME);
    expect(long).toBe('the-very-long-name-of-a-business-that-go');
    // Cut right after a word, the hyphen it leaves is not kept.
    expect(slug(`${'a'.repeat(39)} b`)).toBe('a'.repeat(39));
  });

  it('has nothing in it when the words have no letters or digits to use', () => {
    expect(slug('!!! ???')).toBe('');
    expect(slug('東京 ベーカリー')).toBe('');
    expect(slug('')).toBe('');
    expect(slug(null)).toBe('');
    expect(slug(undefined)).toBe('');
  });

  const maya = { name: 'Maya Torres', email: 'maya.torres@gmail.example' };

  it("comes from the business's name first", () => {
    expect(addressName('Lumen Notes', maya)).toBe('lumen-notes');
  });

  it('comes from her own name when the business has no name to use, never the public ID (LIVE-02)', () => {
    expect(addressName('', maya)).toBe('maya-torres');
    expect(addressName('???', maya)).toBe('maya-torres');
    expect(addressName('東京', maya)).toBe('maya-torres');
    expect(addressName('', maya)).not.toMatch(/^w-/);
  });

  it("comes from her email's part before the @ when she has no name either", () => {
    expect(addressName('', { name: '', email: 'maya.torres@gmail.example' })).toBe('maya-torres');
    expect(addressName('', { name: '山田', email: 'yamada@example.jp' })).toBe('yamada');
  });

  it('is hello when nothing she typed has a usable letter', () => {
    expect(addressName('東京', { name: '山田', email: '山田@example.jp' })).toBe('hello');
  });

  it('gets -2, -3 and so on when it is taken, the name itself first', () => {
    expect(numbered('lumen-notes', 1)).toBe('lumen-notes');
    expect(numbered('lumen-notes', 2)).toBe('lumen-notes-2');
    expect(numbered('lumen-notes', 13)).toBe('lumen-notes-13');
  });

  it('keeps the number inside 40 characters by shortening the name', () => {
    const name = slug(`${'x'.repeat(30)} ${'y'.repeat(30)}`);
    expect(name).toHaveLength(MAX_NAME);
    const second = numbered(name, 2);
    expect(second.length).toBeLessThanOrEqual(MAX_NAME);
    expect(second.endsWith('-2')).toBe(true);
    const tenth = numbered('a'.repeat(MAX_NAME), 10);
    expect(tenth).toBe(`${'a'.repeat(MAX_NAME - 3)}-10`);
    // A cut that lands on a hyphen does not leave two.
    expect(numbered(`${'a'.repeat(37)}-bc`, 2)).toBe(`${'a'.repeat(37)}-2`);
  });
});
