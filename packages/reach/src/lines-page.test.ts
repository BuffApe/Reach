// @vitest-environment node

import { describe, expect, it } from 'vitest';
import { hoursKind, linesFor, nextAddress, purposeOf, storedPurpose } from './lines-page.ts';

// `channels` lists the newest first.
const line = (address: string, purpose = 'sales', kind = 'email') => ({
  id: address,
  kind,
  address,
  purpose,
});
const domain = (name: string, status: string) => ({ id: `d-${name}`, name, status });

const shared = line('w1@mail.reach.example', 'founder');
const maya = line('maya@lumennotes.example', 'founder');
const hello = line('hello@lumennotes.example');

describe('lines for More › Lines', () => {
  it('has only the shared address, and the plain note, before any domain', () => {
    const { note, rows } = linesFor([shared], []);
    expect(note).toBe('shared');
    expect(rows).toEqual([{ line: shared, status: 'ready' }]);
  });

  it('lists email addresses only, until numbers, push and in-app work', () => {
    const phone = line('+15550100', 'sales', 'phone');
    expect(linesFor([phone, shared], []).rows.map((r) => r.line)).toEqual([shared]);
  });

  it('says her addresses wait while her domain is connecting, and keeps the shared one ready', () => {
    const { note, rows } = linesFor([hello, shared], [domain('lumennotes.example', 'pending')]);
    expect(note).toBe('waiting');
    expect(rows.map((r) => [r.line.address, r.status])).toEqual([
      ['w1@mail.reach.example', 'ready'],
      ['hello@lumennotes.example', 'waiting'],
    ]);
  });

  it('lists hers oldest first and leaves the shared address out once her domain is ready', () => {
    const { note, rows } = linesFor([hello, maya, shared], [domain('lumennotes.example', 'ready')]);
    expect(note).toBe('ready');
    expect(rows.map((r) => [r.line.address, r.status])).toEqual([
      ['maya@lumennotes.example', 'ready'],
      ['hello@lumennotes.example', 'ready'],
    ]);
  });

  it('holds an address again when its domain goes wrong, beside one that is ready', () => {
    const domains = [domain('lumennotes.example', 'ready'), domain('late.example', 'wrong')];
    const { note, rows } = linesFor([line('hi@late.example'), hello], domains);
    expect(note).toBe('ready');
    expect(rows.map((r) => r.status)).toEqual(['ready', 'waiting']);
  });

  it('holds a previously ready domain without showing the starter line again', () => {
    const held = { ...domain('lumennotes.example', 'wrong'), lastReadyAt: '2026-11-27T12:00:00Z' };
    expect(linesFor([hello, shared], [held])).toMatchObject({
      held,
      rows: [{ line: hello, status: 'held' }],
    });
  });
});

describe('the next address to add', () => {
  const ready = [domain('lumennotes.example', 'ready')];

  it('offers none before a domain is ready', () => {
    expect(nextAddress([], [], 'maya')).toBeNull();
    expect(nextAddress([], [domain('lumennotes.example', 'pending')], 'maya')).toBeNull();
  });

  it('offers hello, support, hers, signup and news in turn, each with what it is for', () => {
    const added: ReturnType<typeof line>[] = [];
    const offered: unknown[] = [];
    for (let i = 0; i < 6; i++) {
      const next = nextAddress(added, ready, 'maya');
      offered.push(next && [next.name, next.purpose]);
      if (next) added.push(line(`${next.name}@lumennotes.example`));
    }
    expect(offered).toEqual([
      ['hello', 'sales'],
      ['support', 'support'],
      ['maya', 'founder'],
      ['signup', 'social_sign_ups'],
      ['news', 'sales'],
      null,
    ]);
  });

  it('adds on the ready domain, and skips what her first domain step already added', () => {
    expect(nextAddress([maya], ready, 'maya')).toEqual({
      domainId: 'd-lumennotes.example',
      name: 'hello',
      purpose: 'sales',
    });
  });

  it('uses her own line’s ready domain and skips names already used across her domains', () => {
    const company = domain('buffape.example', 'ready');
    const product = domain('buffapereach.example', 'ready');
    const own = line('dalia@buffape.example', 'founder');
    expect(
      nextAddress(
        [
          own,
          line('hello@buffapereach.example'),
          line('support@buffapereach.example'),
          line('signup@buffape.example'),
        ],
        [product, company],
        'mia',
        own,
      ),
    ).toEqual({
      domainId: company.id,
      name: 'news',
      purpose: 'sales',
    });
  });
});

describe('purposes and hours in her words', () => {
  it('maps her four purposes to channels’ and back, and calls an unknown one her own', () => {
    for (const purpose of ['sales', 'support', 'signups', 'own'] as const) {
      expect(purposeOf(storedPurpose(purpose))).toBe(purpose);
    }
    expect(purposeOf('something_else')).toBe('own');
  });

  it('says any time, weekdays between two times, or something else', () => {
    const days = (list: number[], open = '09:00', close = '17:00') =>
      list.map((day) => ({ day, open, close }));
    expect(hoursKind(null)).toEqual({ kind: 'any' });
    expect(hoursKind({ timezone: 'UTC', days: [] })).toEqual({ kind: 'any' });
    expect(hoursKind({ timezone: 'UTC', days: days([1, 2, 3, 4, 5]) })).toEqual({
      kind: 'weekdays',
      from: '09:00',
      to: '17:00',
    });
    expect(hoursKind({ timezone: 'UTC', days: days([1, 2, 3, 4]) })).toEqual({ kind: 'other' });
    expect(hoursKind({ timezone: 'UTC', days: days([0, 1, 2, 3, 4]) })).toEqual({ kind: 'other' });
    const mixed = [...days([1, 2, 3, 4]), ...days([5], '10:00')];
    expect(hoursKind({ timezone: 'UTC', days: mixed })).toEqual({ kind: 'other' });
  });
});
