/**
 * Her people as the page has them (C-006 to C-064): the model's list (`data/roster.ts`) for each
 * import she made, what she said for the ones who left it blank, and every stop since. The counts,
 * the update's gate, the topics and each person's screen read this, so a person reads the same
 * everywhere and a stop counts on every screen at once.
 */
import type { ConsentEntry, Person, Source } from './data/people.ts';
import { consentOf, everyone, from } from './data/roster.ts';
import { IMPORT_ON, SAID_YES } from './data/topics.ts';
import type { People } from './people-store.ts';

/** One import she made: where from, whether a column said who agreed, and what she said for blanks. */
export interface Imported {
  source: Source;
  file: string | null;
  consentColumn: boolean;
  yes: boolean;
}

/** Someone who unsubscribed from everything: every topic and every channel, from that moment. */
export interface Stop {
  id: string;
  at: string;
  from: string;
}

/** One topic's yes or no that a person chose themselves on her public page, dated, with its source. */
export interface Answer {
  id: string;
  topic: string;
  entry: ConsentEntry;
}

/** What the list is made from: her imports, every stop since, and people's own answers. */
type Made = Pick<People, 'imports' | 'stops'> & {
  answers?: readonly Answer[];
  /** People forgotten, or in a forget's hold: never in her list again (C-042). */
  gone?: readonly string[];
};

/** A blank in her file (or a file that says nothing) stays "hasn't answered" unless she said yes. */
function fromFile(p: Person, im: Imported): Person {
  if (im.consentColumn && p.consent.email.state !== 'unknown') return p;
  const email: ConsentEntry = im.yes
    ? { state: 'agreed', from: SAID_YES, at: IMPORT_ON }
    : { state: 'unknown' };
  return { ...p, consent: { ...p.consent, email } };
}

const membersOf = (im: Imported): Person[] =>
  im.source === 'spreadsheet' ? from('spreadsheet').map((p) => fromFile(p, im)) : from(im.source);

/** A stop from everything covers every channel, and so every topic. */
export const stopped = (p: Person, s: Stop): Person => {
  const st: ConsentEntry = { state: 'stopped', from: s.from, at: s.at };
  return { ...p, consent: { email: st, text: st, push: st } };
};

/** Their own answers on her page, on their record: each topic they chose, yes or no. */
const answered = (p: Person, answers: readonly Answer[]): Person => {
  const own = answers.filter((a) => a.id === p.id);
  if (own.length === 0) return p;
  return {
    ...p,
    topics: { ...p.topics, ...Object.fromEntries(own.map((a) => [a.topic, a.entry])) },
  };
};

/** Everyone in her list now, in the order the model has them. */
export function peopleNow(p: Made): Person[] {
  const got = new Map<string, Person>();
  for (const im of p.imports) for (const x of membersOf(im)) got.set(x.id, x);
  return everyone.flatMap((x) => {
    const mine = got.get(x.id);
    if (!mine || p.gone?.includes(x.id)) return [];
    const withAnswers = answered(mine, p.answers ?? []);
    const s = p.stops.find((y) => y.id === x.id);
    return [s ? stopped(withAnswers, s) : withAnswers];
  });
}

/** The slice with its counts made from the list: the one place a count comes from. */
export function withCounts(p: People): People {
  const list = peopleNow(p);
  return { ...p, total: list.length, consent: consentOf(list) };
}

/** One person as the page has them, or undefined when they aren't in her list. */
export const personNow = (p: Made, id: string | null) => peopleNow(p).find((x) => x.id === id);
