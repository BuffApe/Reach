import { describe, expect, it } from 'vitest';
import { areaCodeOf, normalizeEmail, normalizePhone } from './address.ts';

describe('addresses', () => {
  it('shows an email in lower case and compares it without a +tag', () => {
    expect(normalizeEmail('  Priya.Nair+Beta@Example.COM ')).toEqual({
      channel: 'email',
      text: 'priya.nair+beta@example.com',
      normal: 'priya.nair@example.com',
    });
    // A tag alone is not an address: the part before it would be empty.
    expect(normalizeEmail('+news@example.com').normal).toBe('+news@example.com');
  });

  it('compares Gmail addresses without dots, and Googlemail as Gmail', () => {
    expect(normalizeEmail('P.Nair@gmail.com').normal).toBe('pnair@gmail.com');
    expect(normalizeEmail('p.nair+x@googlemail.com').normal).toBe('pnair@gmail.com');
    // Any other provider keeps its dots.
    expect(normalizeEmail('p.nair@example.com').normal).toBe('p.nair@example.com');
  });

  it('takes a US number as ten digits, or eleven with a leading 1', () => {
    for (const written of ['(415) 555-0114', '415.555.0114', '1 415 555 0114', '+1 415 555 0114']) {
      expect(normalizePhone(written)?.normal).toBe('+14155550114');
    }
    expect(normalizePhone(' +1 415 555 0114 ')).toMatchObject({
      channel: 'phone',
      text: '+1 415 555 0114',
    });
  });

  it('takes another country only with a +, and refuses what it cannot compare', () => {
    expect(normalizePhone('+44 20 7946 0958')?.normal).toBe('+442079460958');
    expect(normalizePhone('+1234567')).toBeNull();
    expect(normalizePhone('+1234567890123456')).toBeNull();
    expect(normalizePhone('020 7946 0958')).toBeNull();
    expect(normalizePhone('12345')).toBeNull();
    expect(normalizePhone('')).toBeNull();
  });

  it('gives an area code only for a US number', () => {
    expect(areaCodeOf('+14155550114')).toBe('415');
    expect(areaCodeOf('+442079460958')).toBeNull();
    expect(areaCodeOf('+1415555')).toBeNull();
  });
});
