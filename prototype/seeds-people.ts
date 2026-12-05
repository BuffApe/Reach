/**
 * Milestone 2's named states (people and her own domain). Each is built by playing real store
 * actions from a workspace whose site is read and first email sent, so a state cannot drift from
 * what the store does.
 */
import { badSheet, people, domain as sample, sheet } from './data/people.ts';
import { type Action, type Page, reduce } from './store.ts';

export type PeopleState =
  | 'import-start'
  | 'people-empty'
  | 'people-in'
  | 'person'
  | 'bad-file'
  | 'imported'
  | 'stripe'
  | 'events-empty'
  | 'events-live'
  | 'consent'
  | 'imported-home'
  | 'domain-start'
  | 'domain-records'
  | 'domain-waiting'
  | 'domain-wrong'
  | 'domain-ready'
  | 'domain-skipped'
  | 'domain-smtp'
  | 'domain-smtp-seen'
  | 'people-slow'
  | 'people-error'
  | 'people-offline'
  | 'lines-shared'
  | 'lines-waiting'
  | 'lines-several';

const L = 'prototype.group.lines';
const P = 'prototype.group.people';
const D = 'prototype.group.domain';
const W = 'prototype.group.wrong';

/** The panel's words for each state. */
export const peopleStates = [
  { key: 'import-start', label: 'prototype.state.importStart', group: P },
  { key: 'people-empty', label: 'prototype.state.peopleEmpty', group: P },
  { key: 'bad-file', label: 'prototype.state.badFile', group: P },
  { key: 'imported', label: 'prototype.state.imported', group: P },
  { key: 'people-in', label: 'prototype.state.peopleIn', group: P },
  { key: 'person', label: 'prototype.state.person', group: P },
  { key: 'consent', label: 'prototype.state.consent', group: P },
  { key: 'stripe', label: 'prototype.state.stripe', group: P },
  { key: 'events-empty', label: 'prototype.state.eventsEmpty', group: P },
  { key: 'events-live', label: 'prototype.state.eventsLive', group: P },
  { key: 'imported-home', label: 'prototype.state.importedHome', group: D },
  { key: 'domain-start', label: 'prototype.state.domainStart', group: D },
  { key: 'domain-records', label: 'prototype.state.domainRecords', group: D },
  { key: 'domain-waiting', label: 'prototype.state.domainWaiting', group: D },
  { key: 'domain-wrong', label: 'prototype.state.domainWrong', group: D },
  { key: 'domain-ready', label: 'prototype.state.domainReady', group: D },
  { key: 'domain-skipped', label: 'prototype.state.domainSkipped', group: D },
  { key: 'domain-smtp', label: 'prototype.state.domainSmtp', group: D },
  { key: 'domain-smtp-seen', label: 'prototype.state.domainSmtpSeen', group: D },
  { key: 'lines-shared', label: 'prototype.state.linesShared', group: L },
  { key: 'lines-waiting', label: 'prototype.state.linesWaiting', group: L },
  { key: 'lines-several', label: 'prototype.state.linesSeveral', group: L },
  { key: 'people-slow', label: 'prototype.state.peopleSlow', group: W },
  { key: 'people-error', label: 'prototype.state.peopleError', group: W },
  { key: 'people-offline', label: 'prototype.state.peopleOffline', group: W },
] as const;

const play = (page: Page, ...actions: Action[]): Page => actions.reduce(reduce, page);

/** Her beta list going in: "Not yet" for the ones who left it blank, and where they signed up. */
const csvIn = (base: Page): Page =>
  play(
    base,
    { type: 'people-source', source: 'spreadsheet' },
    { type: 'people-file', file: sheet.file },
    { type: 'people-answer', answer: 'unsure' },
    { type: 'people-where', where: 'Our beta sign-up page' },
    { type: 'people-import' },
  );

/**
 * Everyone in her list now, as it came in: her app's signups (its events), her beta file, then her
 * Stripe customers. Every count is the list's own (`data/roster.ts`).
 */
export const withPeople = (base: Page): Page => {
  const signups = play(base, { type: 'people-key' }, { type: 'people-signups' });
  const live = { ...signups, people: { ...signups.people, live: true } };
  return play(
    csvIn(live),
    { type: 'people-source', source: 'stripe' },
    { type: 'stripe-connect' },
    { type: 'stripe-seen' },
    { type: 'people-import' },
    { type: 'people-again' },
  );
};

/** Her workspace on a self-hosted Reach whose mail server sends only from its own address (C-139). */
const smtp = (page: Page): Page => ({ ...page, domain: { ...page.domain, service: 'smtp' } });

/** Her domain named, then checked `n` times against the fake DNS. */
const checked = (page: Page, name: string, n: number): Page =>
  play(
    page,
    { type: 'domain-name', name },
    { type: 'domain-start' },
    ...Array.from({ length: n }, (): Action => ({ type: 'domain-check' })),
    { type: 'go', screen: 'domain' },
  );

/**
 * A page for one milestone 2 state: `inP` is the workspace with everyone in and her sends so far,
 * `base` the one before anyone came in.
 */
export function seedPeople(state: PeopleState, inP: Page, base: Page): Page {
  const at = (page: Page, screen: Page['screen']): Page => ({ ...page, screen });
  switch (state) {
    case 'import-start':
      return at(base, 'import');
    case 'people-empty':
      return at(base, 'people');
    case 'people-in':
      return at(inP, 'people');
    case 'person': {
      const first = people[0];
      return first ? play(at(inP, 'people'), { type: 'people-open', id: first.id }) : inP;
    }
    case 'bad-file':
      return play(
        base,
        { type: 'people-source', source: 'spreadsheet' },
        { type: 'people-file', file: badSheet.file },
      );
    case 'imported':
      return at(csvIn(base), 'import-review');
    case 'stripe':
      return play(base, { type: 'people-source', source: 'stripe' });
    case 'events-empty':
      return play(base, { type: 'people-source', source: 'events' });
    case 'events-live': {
      const s = play(base, { type: 'people-source', source: 'events' }, { type: 'people-key' });
      return { ...s, people: { ...s.people, live: true } };
    }
    case 'consent':
      return at(inP, 'consent');
    case 'imported-home':
      return at(inP, 'home');
    case 'domain-start':
      return at(inP, 'domain');
    case 'domain-records':
      return play(
        inP,
        { type: 'domain-name', name: sample.name },
        { type: 'domain-start' },
        { type: 'go', screen: 'domain' },
      );
    case 'domain-waiting':
      return checked(inP, sample.slowName, 1);
    case 'domain-wrong':
      return checked(inP, sample.slowName, 2);
    case 'domain-ready':
      return checked(inP, sample.name, 1);
    case 'domain-skipped':
      return play(inP, { type: 'domain-skip' });
    // A self-hosted Reach on a mail server: it sends only from its own address, so no records (C-139).
    case 'domain-smtp':
      return play(
        smtp(inP),
        { type: 'domain-name', name: sample.name },
        { type: 'domain-start' },
        { type: 'go', screen: 'domain' },
      );
    // She closed that page: More says her mail goes from the server's address, Home moves on (C-144).
    case 'domain-smtp-seen':
      return play(
        seedPeople('domain-smtp', inP, base),
        { type: 'domain-seen' },
        { type: 'go', screen: 'home' },
      );
    case 'lines-shared':
      return at(inP, 'lines');
    case 'lines-waiting':
      return at(checked(inP, sample.slowName, 1), 'lines');
    case 'lines-several':
      return at(checked(inP, sample.name, 1), 'lines');
    case 'people-slow':
      return { ...at(inP, 'people'), net: 'slow' };
    case 'people-error':
      return { ...at(inP, 'people'), fault: true };
    case 'people-offline':
      return { ...at(inP, 'people'), net: 'offline' };
  }
}
