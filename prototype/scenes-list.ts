// Milestone 2's people scenes (C-006, C-007): the list, one person, and who agreed. Every count and
// every answer is the list's own (`data/roster.ts`), in English.
import { oneLine } from '../apps/app/src/screens/consent-words.ts';
import { listOf } from '../apps/app/src/screens/formats.ts';
import { shortFrom } from './consent-short.ts';
import { askable, costRow, countsOf, everyone, PEOPLE } from './data/facts.ts';
import type { ConsentEntry, Person } from './data/people.ts';
import { hueFor, people as sample } from './data/people.ts';
import { dayAt } from './day-words.ts';
import { kindEn, kindOptionsEn, kindsEn } from './kind-words-en.ts';
import { recentFor } from './person-recent.ts';
import { one, type Scene, shell, tap, withStates } from './scene-kit.ts';
import { askFor } from './scenes-flow-parts.ts';

const LOOK = { agreed: 'agreed', unknown: 'waiting', 'not-agreed': 'stopped', stopped: 'stopped' };
const LABEL = {
  agreed: 'Agreed',
  unknown: "Hasn't answered",
  'not-agreed': 'Said no',
  stopped: 'Asked us to stop',
};
const n = (x: number) => x.toLocaleString('en-US');

/** Where an answer came from and when, as a person's record says it. */
export const sourceOf = (e: ConsentEntry) =>
  e.from && e.at ? `${e.from}, ${dayAt('en-US', e.at)}` : "We haven't asked yet";

/** Everyone the count says, the named people first: the scenes show the first few above the fold. */
const rows = everyone.map((p) => ({
  id: p.id,
  name: p.name,
  hue: hueFor(p.name),
  kind: kindEn(p.kind ?? 'new'),
  tags: listOf(p.tags, 'en-US'),
  consent: LOOK[p.consent.email.state],
  consentLabel: LABEL[p.consent.email.state],
}));

/** A chip narrows the list: the count says how many it shows, and how many of them agreed. */
export const narrowedTo = (shown: typeof rows) => ({
  rows: shown,
  total: n(shown.length),
  agreed: n(shown.filter((r) => r.consentLabel === LABEL.agreed).length),
});

export const people = {
  total: n(PEOPLE.total),
  agreed: n(PEOPLE.agreed),
  rows,
  search: '',
  tag: 'all',
  // Everyone, each kind someone is (New last), then the tags (C-115).
  tags: [
    { id: 'all', label: 'Everyone' },
    ...(['customer', 'investor', 'partner', 'supplier', 'press', 'new'] as const).map((k) => ({
      id: `kind:${k}`,
      label: kindsEn(k),
    })),
    { id: 'tag:beta user', label: 'beta user' },
    { id: 'tag:paying', label: 'paying' },
  ],
  onSearch: tap,
  onTag: tap,
  onOpen: tap,
  onImport: tap,
  onConsent: tap,
};

const priya = sample[0] as Person;
/** Her row, chosen in the list beside her page on a tablet or computer. */
export const priyaId = priya.id;
const row = (channel: string, e: ConsentEntry) => ({
  channel,
  consent: LOOK[e.state],
  consentLabel: LABEL[e.state],
  source: sourceOf(e),
});

/** A grid cell's short word, so it keeps to one line, as in the comp. */
const SHORT = {
  agreed: 'Agreed',
  unknown: 'No answer',
  'not-agreed': 'Said no',
  stopped: 'Stopped',
};
/** Where, then when, in the few words a cell's two lines hold ("Your import · Nov 15", PEOPLE-22). */
const sinceOf = (e: ConsentEntry) =>
  e.from && e.at ? `${shortFrom(e.from)} · ${oneLine(dayAt('en-US', e.at))}` : undefined;
const cell = (channel: string, e: ConsentEntry) => ({
  channel,
  state: e.state === 'not-agreed' ? 'notAgreed' : e.state,
  label: SHORT[e.state],
  source: sinceOf(e),
});
/**
 * Her answers by topic: the import's yes counts for the newsletter and product updates (what it
 * asked); offers and her own topics haven't been asked. Nothing brought texts in. No cell offers
 * Ask: an ask can't send yet, so the build leaves it out (PEOPLE-02).
 */
export const gridOf = (p: Person, topics: readonly [string, string][]) => ({
  channels: [
    { id: 'email', label: 'Email' },
    { id: 'text', label: 'Texts' },
  ],
  rows: topics.map(([topic, label]) => {
    // A stop from everything answers every topic; otherwise only the two the import asked about.
    const asked =
      topic === 'newsletter' || topic === 'updates' || p.consent.email.state === 'stopped';
    const unknown: ConsentEntry = { state: 'unknown' };
    return {
      topic,
      label,
      cells: [
        cell('Email', asked ? p.consent.email : unknown),
        cell('Texts', asked ? p.consent.text : unknown),
      ],
    };
  }),
  askLabel: 'Ask',
});
export const STARTERS: [string, string][] = [
  ['newsletter', 'Newsletter'],
  ['updates', 'Product updates'],
  ['offers', 'Offers'],
];

/** One person's consent by channel, as their record says it. */
export const consentRows = (p: Person) => [
  row('Email', p.consent.email),
  row('Texts', p.consent.text),
];

/** Her newest conversations and how long they have talked (PEOPLE-06), from the inbox's threads. */
const recent = recentFor(priya.name);

export const person = {
  name: priya.name,
  hue: hueFor(priya.name),
  email: priya.email,
  phone: priya.phone,
  tags: priya.tags,
  kind: { id: 'investor', label: kindEn('investor'), options: kindOptionsEn },
  origin: 'Brought in from beta-users.csv',
  zone: 'Pacific Time',
  zoneFrom: 'From your file',
  since: recent.since,
  recent: recent.recent ? { ...recent.recent, onOpen: tap } : undefined,
  consent: consentRows(priya),
  // Her topics by channel: the page shows them wherever she opens (C-059).
  grid: gridOf(priya, STARTERS),
  mergeWith: `${priya.mergeWith?.name}, ${priya.mergeWith?.email}`,
  mergeName: priya.mergeWith?.name,
  mergeEmail: priya.mergeWith?.email,
  onBack: tap,
  onEmail: tap,
  onNote: tap,
  onMerge: tap,
  onUndoMerge: tap,
  onKindPick: tap,
  onKind: tap,
  onKindDecline: tap,
  onKindUndo: tap,
};

const group = (channel: string, list: readonly Person[], ch: 'email' | 'text') => {
  const c = countsOf(list, ch);
  return {
    channel,
    counts: [
      { label: 'Agreed', count: n(c.agreed) },
      { label: 'Said no', count: n(c.notAgreed) },
      { label: 'Asked us to stop', count: n(c.stopped) },
      { label: "Hasn't answered", count: n(c.unknown) },
    ],
  };
};

/**
 * The ask goes only to people who haven't answered: never to anyone who asked us to stop. It can't
 * send yet, so the build passes no `onAsk` and the screen draws none of it (PEOPLE-02).
 */
const asking = askable().length;
const consent = {
  groups: [group('Email', everyone, 'email')],
  waiting: asking,
  ask: {
    draft:
      "Hi, it's Maya from Lumen Notes. Do you still want to hear from us? Reply yes and we'll keep in touch. Reply no and we'll stop.\n\nSent with BuffApe Reach",
    people: `${asking} people who haven't answered`,
    time: 'Now',
    cost: costRow(asking),
    button: `Ask ${asking} people`,
    audience: askFor(
      'consent',
      asking,
      everyone.filter((p) => p.consent.email.state === 'stopped').map((p) => p.name),
    ),
  },
  onDomain: tap,
};

/** Maya, the Owner, as a Watcher's screens draw her: her face where their role has no button. */
export const ownerMaya = { name: 'Maya Torres', first: 'Maya', hue: 32 };
/** A Watcher reads (C-125): no Bring in people, no kind picker, no Merge them, no Ask. */
const watcher = { readOnly: true, owner: ownerMaya };

export const listScenes: Scene[] = [
  ...withStates('contacts-and-merge', 'Your people', 'ShellPeopleView', { ...shell, ...people }),
  one('people-watcher', 'Your people · as a Watcher', 'ShellPeopleView', {
    ...shell,
    ...people,
    ...watcher,
  }),
  one('people-empty', 'Your people · empty', 'ShellPeopleView', {
    ...shell,
    ...people,
    total: '0',
    agreed: '0',
    rows: [],
    empty: true,
  }),
  // "What they agreed to, by topic" lists her topics, each by channel.
  ...withStates('person', 'One person', 'ShellPersonView', {
    ...shell,
    ...person,
    grid: gridOf(priya, STARTERS),
  }),
  // A Watcher reads her: the kind is a word, the suggestion doesn't ask them, no Merge them.
  one('person-watcher', 'One person · as a Watcher', 'ShellPersonView', {
    ...shell,
    ...person,
    grid: gridOf(priya, STARTERS),
    ...watcher,
  }),
  one('person-merged', 'One person · merged', 'ShellPersonView', {
    ...shell,
    ...person,
    grid: gridOf(priya, STARTERS),
    merged: true,
  }),
  ...withStates('consent-per-channel', 'Who agreed', 'ShellConsentView', { ...shell, ...consent }),
];
