import { describe, expect, it } from 'vitest';
import type { Standings } from './consent.ts';
import type { Consent } from './entity.ts';
import { channelsFor } from './import-consent.ts';
import { peopleOf, readRow, saidBy } from './import-people.ts';
import type { ImportField } from './vocabulary.ts';

const NOW = new Date('2026-11-19T12:00:00Z');
const MAPPING: ImportField[] = ['email', 'name', 'phone', 'signedUp', 'consent'];
const read = (rows: string[][]) => rows.map((cells, i) => readRow(cells, i + 2, MAPPING, NOW));

describe('what a consent cell says', () => {
  it('reads yes, no and stop in either language, and anything else as no answer', () => {
    expect(['yes', ' Y ', 'TRUE', '1', 'Sí', 'subscribed'].map(saidBy)).toEqual(
      Array(6).fill('agreed'),
    );
    expect(['no', 'false', '0', 'declined'].map(saidBy)).toEqual(Array(4).fill('not-agreed'));
    expect(['unsubscribed', 'STOP', 'opted out'].map(saidBy)).toEqual(Array(3).fill('stopped'));
    expect(['', 'maybe', 'yes please'].map(saidBy)).toEqual(Array(3).fill('unknown'));
  });
});

describe('reading a row', () => {
  it('keeps what the columns give, and a good phone number', () => {
    const row = readRow(
      ['ana@example.com', 'Ana', '+1 415 555 0114', '2026-10-03', 'yes'],
      2,
      MAPPING,
      NOW,
    );
    expect(row).toMatchObject({
      problem: null,
      email: 'ana@example.com',
      name: 'Ana',
      phone: '+1 415 555 0114',
      said: 'agreed',
    });
    expect(row.signedUp?.toISOString()).toBe('2026-10-03T12:00:00.000Z');
  });

  it('cannot use a row without an email address, or with one that is not', () => {
    expect(read([['', 'Ana', '', '', '']])[0]).toMatchObject({ problem: 'noEmail', email: null });
    expect(read([['Ana <ana@example.com>', '', '', '', '']])[0]).toMatchObject({
      problem: 'notAnEmail',
    });
  });

  it('leaves out a phone number we cannot read, and a signup day that is not one or has not come', () => {
    expect(read([['a@example.com', '', 'call me', '', '']])[0]?.phone).toBeNull();
    expect(read([['a@example.com', '', '', 'last spring', '']])[0]?.signedUp).toBeNull();
    expect(read([['a@example.com', '', '', '2027-01-01', '']])[0]?.signedUp).toBeNull();
    expect(read([['a@example.com', '', '', '2026-13-45', '']])[0]?.signedUp).toBeNull();
    expect(
      read([['a@example.com', '', '', '2026-10-03T08:00:00Z', '']])[0]?.signedUp?.toISOString(),
    ).toBe('2026-10-03T08:00:00.000Z');
  });

  it('takes the first filled column when two mean the same', () => {
    const row = readRow(['', 'second@example.com'], 2, ['email', 'email'], NOW);
    expect(row.email).toBe('second@example.com');
  });
});

describe('the people in a file', () => {
  it('makes one person of rows that share an address however it is written', () => {
    const people = peopleOf(
      read([
        ['Priya.Nair+beta@gmail.com', 'Priya Nair', '', '2026-10-05', ''],
        ['priyanair@gmail.com', '', '+1 415 555 0114', '2026-10-03', 'yes'],
        ['bo@example.com', 'Bo', '+1 415 555 0114', '', ''],
        ['cy@example.com', 'Cy', '', '', ''],
        ['', 'No email', '', '', 'yes'],
      ]),
    );
    expect(people).toHaveLength(2);
    const [priya, cy] = people;
    expect(priya?.rows.map((row) => row.row)).toEqual([2, 3, 4]);
    expect(priya?.name).toBe('Priya Nair');
    expect(priya?.emails).toEqual([
      'Priya.Nair+beta@gmail.com',
      'priyanair@gmail.com',
      'bo@example.com',
    ]);
    expect(priya?.phones).toEqual(['+1 415 555 0114']);
    expect(priya?.signedUp?.toISOString()).toBe('2026-10-03T12:00:00.000Z');
    expect(priya?.said).toBe('agreed');
    expect(cy).toMatchObject({ name: 'Cy', said: 'unknown', signedUp: null });
  });

  it('reads several rows of one person carefully: a stop beats a no beats a yes beats nothing', () => {
    const said = (...cells: string[]) =>
      peopleOf(read(cells.map((cell) => ['a@example.com', '', '', '', cell])))[0]?.said;
    expect(said('yes', 'no', 'stop')).toBe('stopped');
    expect(said('yes', 'no')).toBe('not-agreed');
    expect(said('', 'yes')).toBe('agreed');
    expect(said('', '')).toBe('unknown');
  });
});

const answered = (state: Consent['state'], channel: Consent['channel'] = 'email'): Standings => ({
  email: null,
  text: null,
  [channel]: { state } as Consent,
});

describe('where an import may write an answer', () => {
  it('fills in a person who has not answered, on email only', () => {
    expect(channelsFor(undefined, 'agreed')).toEqual(['email']);
    expect(channelsFor(undefined, 'not-agreed')).toEqual(['email']);
  });

  it('writes a stop on every channel they have not stopped on yet', () => {
    expect(channelsFor(undefined, 'stopped')).toEqual(['email', 'text']);
    expect(channelsFor(answered('agreed'), 'stopped')).toEqual(['email', 'text']);
    expect(channelsFor(answered('stopped', 'text'), 'stopped')).toEqual(['email']);
    expect(
      channelsFor(
        { email: { state: 'stopped' } as Consent, text: { state: 'stopped' } as Consent },
        'stopped',
      ),
    ).toEqual([]);
  });

  it('never writes over a stop, and never turns a recorded answer into a yes', () => {
    expect(channelsFor(answered('stopped'), 'agreed')).toEqual([]);
    expect(channelsFor(answered('stopped'), 'not-agreed')).toEqual([]);
    expect(channelsFor(answered('not-agreed'), 'agreed')).toEqual([]);
    expect(channelsFor(answered('agreed'), 'agreed')).toEqual([]);
  });

  it('lets a no replace a yes', () => {
    expect(channelsFor(answered('agreed'), 'not-agreed')).toEqual(['email']);
  });
});
