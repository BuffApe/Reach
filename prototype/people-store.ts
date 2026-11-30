/**
 * The people slice of the prototype's store (C-006 to C-010): the list, one person, the three ways
 * to bring people in, and consent counts. Pure like the rest: a journey is these actions at once.
 */
import {
  badSheet,
  type Channel,
  type Column,
  type Counts,
  type Field,
  noCounts,
  type Review,
  type Source,
  sheet,
} from './data/people.ts';
import { csvReview, oldListReview, signupsReview, stripeReview } from './data/reviews.ts';
import { type Answer, type Imported, type Stop, withCounts } from './people-now.ts';
import type { Screen } from './store.ts';

export interface People {
  /** How many people are in, and what they said: always counted from the list (`people-now.ts`). */
  total: number;
  consent: Record<Channel, Counts>;
  /** The imports she made, and who unsubscribed from everything since. */
  imports: readonly Imported[];
  stops: readonly Stop[];
  /** What people chose for each topic themselves, on her public page (C-064). */
  answers: readonly Answer[];
  search: string;
  tag: string | null;
  personId: string | null;
  /** The way she chose to bring people in. */
  source: Source | null;
  file: string | null;
  columns: readonly Column[];
  /** "Did they agree to email?" and "where did they sign up?" Never yes until she says so. */
  answer: 'yes' | 'unsure';
  where: string;
  /** The import that just finished: the review shows its result. */
  done: Source | null;
  /** The column whose meaning she is choosing. */
  editing: string | null;
  eventSource: boolean;
  /** Her product has sent real events (the last three show). */
  live: boolean;
  testSent: boolean;
  /** She merged the suggested duplicate on the person open; it can be undone for a short time. */
  merged: boolean;
  /** She asked the people who haven't answered. */
  asked: boolean;
  /** Out of her list: being forgotten, or forgotten and never brought back (C-042). */
  gone: readonly string[];
}

export const noPeople: People = {
  total: 0,
  consent: { email: noCounts, text: noCounts, push: noCounts },
  imports: [],
  stops: [],
  answers: [],
  search: '',
  tag: null,
  personId: null,
  source: null,
  file: null,
  columns: [],
  answer: 'unsure',
  where: '',
  done: null,
  editing: null,
  eventSource: false,
  live: false,
  testSent: false,
  merged: false,
  asked: false,
  gone: [],
};

export type PeopleAction =
  | { type: 'people-source'; source: Source }
  | { type: 'people-file'; file: string }
  | { type: 'people-edit'; header: string | null }
  | { type: 'people-match'; header: string; field: Field }
  | { type: 'people-merge' }
  | { type: 'people-unmerge' }
  | { type: 'people-review' }
  | { type: 'people-answer'; answer: 'yes' | 'unsure' }
  | { type: 'people-where'; where: string }
  | { type: 'people-import' }
  | { type: 'people-again' }
  | { type: 'people-key' }
  | { type: 'people-test' }
  | { type: 'people-ask' }
  /** People who signed up in her app come in as her product tells us. */
  | { type: 'people-signups' }
  | { type: 'people-open'; id: string }
  | { type: 'people-search'; value: string }
  | { type: 'people-tag'; tag: string | null };

/** Is there a column she (or we) matched to email addresses? */
export const emailFound = (columns: readonly Column[]) => columns.some((c) => c.field === 'email');

/** What the import in progress will do, from its source and file. */
export function reviewFor(p: People): Review {
  if (p.source === 'stripe') return stripeReview;
  if (p.source === 'events') return signupsReview;
  const base = p.file === badSheet.file ? oldListReview : csvReview;
  // Without a column matched to consent, the file says nothing: she is asked about everyone.
  return p.columns.some((c) => c.field === 'consent')
    ? base
    : { ...base, said: 0, blank: base.people, textAgreed: 0, counts: undefined };
}

/**
 * The import goes in: its people join the list as the model has them, with what the file said
 * or, for blanks, what she said; every count follows from the list.
 */
function bringIn(p: People): People {
  const source = p.source ?? 'spreadsheet';
  const im: Imported = {
    source,
    file: p.file,
    consentColumn: p.columns.some((c) => c.field === 'consent'),
    yes: p.answer === 'yes',
  };
  return withCounts({
    ...p,
    imports: [...p.imports.filter((x) => x.source !== source), im],
    done: p.source,
  });
}

export function reducePeople(p: People, a: PeopleAction): People {
  switch (a.type) {
    case 'people-source':
      return { ...p, source: a.source, done: null, answer: 'unsure', where: '' };
    case 'people-file': {
      const picked = a.file === badSheet.file ? badSheet : sheet;
      return { ...p, file: picked.file, columns: picked.columns };
    }
    case 'people-edit':
      return { ...p, editing: a.header };
    case 'people-merge':
      return { ...p, merged: true };
    case 'people-unmerge':
      return { ...p, merged: false };
    case 'people-match':
      return {
        ...p,
        editing: null,
        columns: p.columns.map((c) => (c.header === a.header ? { ...c, field: a.field } : c)),
      };
    case 'people-answer':
      return { ...p, answer: a.answer };
    case 'people-where':
      return { ...p, where: a.where };
    case 'people-import':
      return bringIn(p);
    case 'people-signups':
      return { ...bringIn({ ...p, source: 'events' }), source: p.source, done: p.done };
    case 'people-again':
      return {
        ...p,
        source: null,
        file: null,
        columns: [],
        answer: 'unsure',
        where: '',
        done: null,
      };
    case 'people-key':
      return { ...p, eventSource: true };
    case 'people-test':
      return { ...p, testSent: true };
    case 'people-ask':
      return { ...p, asked: true };
    case 'people-open':
      return { ...p, personId: a.id, merged: false };
    case 'people-search':
      return { ...p, search: a.value };
    case 'people-tag':
      return { ...p, tag: a.tag };
    case 'people-review':
      return p;
  }
}

/** The screen an action lands on, when it moves her. */
export function peopleScreen(a: PeopleAction, next: People): Screen | undefined {
  switch (a.type) {
    case 'people-source':
      return a.source === 'spreadsheet'
        ? 'import-file'
        : a.source === 'stripe'
          ? 'stripe'
          : 'events';
    case 'people-review':
      // A spreadsheet we can't read the emails from stays where she can pick the column.
      return next.source === 'spreadsheet' && !emailFound(next.columns)
        ? undefined
        : 'import-review';
    case 'people-open':
      return 'person';
    case 'people-again':
      return 'import';
    default:
      return undefined;
  }
}
