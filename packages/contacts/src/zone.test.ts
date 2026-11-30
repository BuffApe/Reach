import { describe, expect, it } from 'vitest';
import { AREA_ZONES } from './areas.ts';
import { betterZone, validZone, zoneFor } from './zone.ts';

const BUSINESS = 'America/Chicago';

describe('time zones (Q8)', () => {
  it('spells a zone as Intl does, and knows one that is not', () => {
    expect(validZone('america/new_york')).toBe('America/New_York');
    expect(validZone('Europe/London')).toBe('Europe/London');
    expect(validZone('Mars/Base')).toBeNull();
    expect(validZone('')).toBeNull();
  });

  it('takes the file or event first, then the area code, then the business', () => {
    expect(zoneFor({ given: 'Europe/London', phone: '+14155550114', business: BUSINESS })).toEqual({
      zone: 'Europe/London',
      from: 'file',
    });
    expect(zoneFor({ phone: '+14155550114', business: BUSINESS })).toEqual({
      zone: 'America/Los_Angeles',
      from: 'area-code',
    });
    expect(zoneFor({ phone: '+442079460958', business: BUSINESS })).toEqual({
      zone: BUSINESS,
      from: 'business',
    });
    expect(zoneFor({ business: BUSINESS })).toEqual({ zone: BUSINESS, from: 'business' });
  });

  it('ignores a given zone that is not one, and a US code it has no guess for', () => {
    expect(zoneFor({ given: 'Mars/Base', business: BUSINESS }).from).toBe('business');
    // Toll-free is no place.
    expect(zoneFor({ phone: '+18005550100', business: BUSINESS }).from).toBe('business');
  });

  it('keeps what it has unless the new one is worth more', () => {
    const business = { zone: BUSINESS, from: 'business' } as const;
    const guess = { zone: 'America/New_York', from: 'area-code' } as const;
    const file = { zone: 'Europe/London', from: 'file' } as const;
    expect(betterZone(business, guess)).toEqual(guess);
    expect(betterZone(guess, file)).toEqual(file);
    expect(betterZone(file, guess)).toEqual(file);
    expect(betterZone(guess, business)).toEqual(guess);
    expect(betterZone(guess, { zone: 'America/Denver', from: 'area-code' })).toEqual(guess);
  });

  it('has a real zone behind every area code, and the well-known ones right', () => {
    for (const [code, zone] of AREA_ZONES) {
      expect(code).toMatch(/^\d{3}$/);
      expect(validZone(zone), `${code} → ${zone}`).toBe(zone);
    }
    expect(AREA_ZONES.get('212')).toBe('America/New_York');
    expect(AREA_ZONES.get('312')).toBe('America/Chicago');
    expect(AREA_ZONES.get('303')).toBe('America/Denver');
    expect(AREA_ZONES.get('602')).toBe('America/Phoenix');
    expect(AREA_ZONES.get('415')).toBe('America/Los_Angeles');
    expect(AREA_ZONES.get('907')).toBe('America/Anchorage');
    expect(AREA_ZONES.get('808')).toBe('Pacific/Honolulu');
    expect(AREA_ZONES.get('800')).toBeUndefined();
  });
});
