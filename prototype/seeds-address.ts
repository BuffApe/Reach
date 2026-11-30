// Her own address in the named states: connected as journey 1 does it, and the states of journey 1
// that come before it, when nothing has gone to anyone but her (Q7).
import { domain as sample } from './data/people.ts';
import { type Action, type Page, reduce } from './store.ts';

/**
 * Her own address connected, as journey 1 does it: named, its records added, and one check that
 * finds them. Until then mail goes only to her (Q7), so every send to her people comes after this.
 */
const toConnect: Action[] = [
  { type: 'domain-name', name: sample.name },
  { type: 'domain-start' },
  { type: 'domain-check' },
];

/** The page with her address connected. */
export const connectAddress = (page: Page): Page => toConnect.reduce(reduce, page);

/** Milestone 2's states up to her address: Home's next step, who agreed, the domain and the lines. */
export const BEFORE_ADDRESS: ReadonlySet<string> = new Set<string>([
  'imported-home',
  'consent',
  'domain-start',
  'domain-records',
  'domain-waiting',
  'domain-wrong',
  'domain-ready',
  'domain-skipped',
  'domain-smtp',
  'domain-smtp-waiting',
  'lines-shared',
  'lines-waiting',
  'lines-several',
]);
