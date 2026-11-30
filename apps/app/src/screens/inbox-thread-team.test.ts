// What the team does around a reply (C-114): naming a teammate with "@", and how long ago they replied.
import { describe, expect, it } from 'vitest';
import type { Member } from './inbox-data.ts';
import { mentionableOf, mentioned, mentionsIn } from './inbox-thread-team.ts';
import { agoOf } from './inbox-words.ts';

const member = (id: string, first: string, role: Member['role']): Member => ({
  id,
  name: `${first} Okafor`,
  first,
  role,
});
const maya = member('u1', 'Maya', 'owner');
const sam = member('u2', 'Sam', 'teammate');
const ana = member('u3', 'Ana', 'teammate');
const wes = member('u4', 'Wes', 'watcher');

describe('who a note can name', () => {
  it('offers the owner and the teammates, never her and never a watcher', () => {
    const team = mentionableOf([maya, sam, ana, wes], maya);
    expect(team.map((m) => [m.key, m.first])).toEqual([
      ['u2', 'Sam'],
      ['u3', 'Ana'],
    ]);
    expect(mentionableOf([maya, sam, wes], sam).map((m) => m.first)).toEqual(['Maya']);
    expect(mentionableOf([maya], maya)).toEqual([]);
  });

  it('finds each teammate the words name with "@", in any case, once', () => {
    const team = mentionableOf([maya, sam, ana], maya);
    expect(mentionsIn('@Sam can you take this?', team)).toEqual(['u2']);
    expect(mentionsIn('ping @sam, and @ANA too. @Sam again', team)).toEqual(['u2', 'u3']);
    expect(mentionsIn('nobody here', team)).toEqual([]);
    expect(mentionsIn('', team)).toEqual([]);
  });

  it('does not take a longer name, an address or a name without "@" for a mention', () => {
    const team = mentionableOf([maya, sam], maya);
    expect(mentionsIn('@Samantha will do it', team)).toEqual([]);
    expect(mentionsIn('write to lee@sam.com', team)).toEqual([]);
    expect(mentionsIn('Sam knows', team)).toEqual([]);
    expect(mentionsIn('(@Sam)', team)).toEqual(['u2']);
  });

  it('takes a name with a mark in it whole', () => {
    const team = mentionableOf([maya, member('u5', 'D.J.', 'teammate')], maya);
    expect(mentionsIn('@D.J. has it', team)).toEqual(['u5']);
    expect(mentionsIn('@DxJx has it', team)).toEqual([]);
  });

  it('fills the half-typed name when one is picked', () => {
    expect(mentioned('Can you take this? @', 'Sam')).toBe('Can you take this? @Sam ');
    expect(mentioned('@Sa', 'Sam')).toBe('@Sam ');
    expect(mentioned('Hi @Sam and @Ma', 'Maya')).toBe('Hi @Sam and @Maya ');
    expect(mentioned('No at sign', 'Sam')).toBe('No at sign');
  });
});

describe('how long ago', () => {
  const now = Date.parse('2026-11-21T10:00:00Z');
  const before = (ms: number) => new Date(now - ms).toISOString();

  it('says whole minutes, at least one, in her language', () => {
    expect(agoOf('en', before(60_000), now)).toBe('1 minute ago');
    expect(agoOf('en', before(10_000), now)).toBe('1 minute ago');
    expect(agoOf('en', before(4 * 60_000 + 20_000), now)).toBe('4 minutes ago');
    expect(agoOf('es', before(2 * 60_000), now)).toBe('hace 2 minutos');
  });
});
