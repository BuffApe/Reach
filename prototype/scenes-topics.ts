// Topics (C-059): the topics she starts with and adds, one topic with who agreed by name and the ask,
// the limit on emails per person, and one person's consent by topic. Sample text, in English.

import { gridOf, STARTERS } from './consent-grid.ts';
import { shortFrom } from './consent-short.ts';
import {
  agreesTo,
  costWords,
  countsOf,
  DEFAULT_LIMIT,
  everyone,
  from,
  PEOPLE,
} from './data/facts.ts';
import { hueFor, type Person } from './data/people.ts';
import { STOP_FROM, STOP_ON } from './data/topics.ts';
import { dayAt } from './day-words.ts';
import { stopped } from './people-now.ts';
import { one, type Scene, shell, tap, withStates } from './scene-kit.ts';
import { askFor } from './scenes-flow-parts.ts';
import { consentRows, people, person, priyaId } from './scenes-list.ts';

/** The ask as it arrives: from her main line, in her layout, with the footer. */
const askEmail = (topic: string, about: string) => ({
  name: 'Lumen Notes',
  style: 'bold',
  logo: true,
  from: 'hello@lumennotes.example',
  subject: `Would you like to hear about ${topic.toLowerCase()}?`,
  body: `Hi Dana, we sometimes send ${topic.toLowerCase()}: ${about} Would you like it? Tap Yes in this email. If you do nothing, nothing changes.`,
  signature: 'Maya · Lumen Notes',
  address: '12 Main Street, Suite 4, Brooklyn, NY 11201',
  unsubscribe: 'Unsubscribe or choose what you hear about',
  host: 'Sent with BuffApe Reach',
});

/** Where the yeses came from: her import file's Newsletter column, and signups in her app. */
const yesFromFile = countsOf(from('spreadsheet'), 'email').agreed;
const yesFromApp = countsOf(from('events'), 'email').agreed;

/** Each topic's name and how many agreed; where the counts come from is one caption under them. */
const start = [
  { id: 'newsletter', label: 'Newsletter', agreed: String(PEOPLE.agreed) },
  { id: 'updates', label: 'Product updates', agreed: String(PEOPLE.agreed) },
  { id: 'offers', label: 'Offers', agreed: '0', none: true },
];
const beta = { id: 'topic-1', label: 'Beta invites', agreed: '0', none: true };
const list = {
  ...shell,
  onAdd: tap,
  onOpen: tap,
  onPublic: tap,
  onRestore: tap,
  onLimits: tap,
  limit: `No one gets more than ${DEFAULT_LIMIT} a week`,
};

/** Priya's answers by topic, with the topic she added: from her record. */
const priya = everyone[0] as Person;
const withBeta: [string, string][] = [...STARTERS, ['topic-1', 'Beta invites']];
const grid = gridOf(priya, withBeta);
/**
 * After she unsubscribed from everything, from the footer of the update that reached her: every
 * topic and every channel says so, and none offers an ask.
 */
const priyaStopped = stopped(priya, { id: priya.id, at: STOP_ON, from: STOP_FROM });
const stoppedGrid = gridOf(priyaStopped, withBeta);

const withGrid = (g: object) => ({
  ...shell,
  ...person,
  grid: g,
  mergeWith: undefined,
  onBack: tap,
});

/** Where a yes came from and when, in a row's few words ("Your import · Nov 15"). */
const whereOf = (e: Person['consent']['email']) =>
  e.from && e.at ? `${shortFrom(e.from)} · ${dayAt('en-US', e.at)}` : "We haven't asked yet";
/** Everyone who agreed to product updates, each with where their yes came from. */
const agreedAll = everyone
  .filter((p) => agreesTo(p, 'updates'))
  .map((p) => ({ id: p.id, name: p.name, source: whereOf(p.consent.email), hue: hueFor(p.name) }));
const who = agreedAll.slice(0, 5);
const topic = {
  ...shell,
  title: 'Product updates',
  count: `${PEOPLE.agreed} of ${PEOPLE.total} agreed to email`,
  from: `From your import on Nov 15 (${yesFromFile}), and signups since (${yesFromApp}).`,
  people: who,
  more: `and ${agreedAll.length - who.length} more`,
  rest: agreedAll.slice(who.length),
  editName: 'Product updates',
  editAbout: '',
  changed: false,
  canSave: true,
  removable: false,
  onBack: tap,
  onName: tap,
  onAbout: tap,
  onSave: tap,
  onPerson: tap,
  // No `onAsk`: an ask can't send yet, so the build draws none of it (PEOPLE-02).
  onRemove: tap,
};
const offers = {
  ...topic,
  title: 'Offers',
  count: 'Nobody has answered yet',
  from: 'Their answers show up here, with where each came from and when.',
  people: [],
  more: undefined,
  rest: undefined,
  editName: 'Offers',
  ask: {
    who: `${PEOPLE.agreed} people`,
    when: 'tomorrow at 10:00 AM their time',
    cost: costWords(PEOPLE.agreed),
    asked: false,
    topic: 'offers',
    email: askEmail('Offers', 'Discounts and deals, only now and then.'),
    audience: askFor(
      'topic',
      PEOPLE.agreed,
      everyone.filter((p) => p.consent.email.state !== 'agreed').map((p) => p.name),
    ),
  },
};
export const mine = {
  ...offers,
  title: 'Beta invites',
  editName: 'Beta invites',
  editAbout: 'First look at new features, a few times a year.',
  removable: true,
  ask: {
    ...offers.ask,
    topic: 'beta invites',
    email: askEmail('Beta invites', 'First look at new features, a few times a year.'),
  },
};

export const adding = { ...shell, name: '', about: '', onName: tap, onAbout: tap, onSave: tap };
const framed = (
  f: 'tablet' | 'desktop',
  key: string,
  title: string,
  view: 'ShellTopicsView' | 'ShellPeopleView' | 'ShellTopicView',
  props: Record<string, unknown>,
): Scene => ({ ...one(key, title, view, props), frame: f }) as Scene;

export const topicsScenes: Scene[] = [
  ...withStates('topics', 'Topics · the three to start', 'ShellTopicsView', {
    ...list,
    rows: start,
  }),
  one('topics-added', 'Topics · one added', 'ShellTopicsView', {
    ...list,
    rows: [...start, beta],
  }),
  one('topics-nobody', 'Topics · one nobody has agreed to', 'ShellTopicsView', {
    ...list,
    // One wording for a topic nobody has answered, whoever added it.
    rows: [...start.slice(0, 2), beta, start[2]],
  }),
  one('topics-removed', 'Topics · one removed, with undo', 'ShellTopicsView', {
    ...list,
    rows: start,
    removed: 'Beta invites',
  }),
  one('topic-open', 'A topic · who agreed, by name', 'ShellTopicView', topic),
  one('topic-none', 'A topic · nobody has answered yet', 'ShellTopicView', offers),
  // A Watcher reads (C-125): no Add a topic, and a topic's words as text, with no field.
  one('topics-watcher', 'Topics · as a Watcher', 'ShellTopicsView', {
    ...list,
    rows: [...start, beta],
    readOnly: true,
  }),
  one('topic-watcher', 'A topic · as a Watcher', 'ShellTopicView', { ...mine, readOnly: true }),
  one('topic-mine', 'A topic she added · rename, describe, remove', 'ShellTopicView', mine),
  one('topic-add', 'Add a topic', 'ShellTopicAddView', adding),
  one('topic-add-typed', 'Add a topic · typed', 'ShellTopicAddView', {
    ...adding,
    name: 'Beta invites',
    about: 'First look at new features, a few times a year.',
  }),
  one('topic-add-taken', 'Add a topic · the name is taken', 'ShellTopicAddView', {
    ...adding,
    name: 'Offers',
    taken: true,
  }),
  one('limits', 'Emails per person', 'ShellLimitsView', {
    ...shell,
    limit: DEFAULT_LIMIT,
    options: [2, 3, 5, 7].map((n) => ({ id: String(n), label: `${n} a week` })),
    // The live sentence at her limit: at 5 a week, nobody has reached it.
    atLimit: `Nobody has reached ${DEFAULT_LIMIT} this week`,
    onBack: tap,
    onLimit: tap,
  }),
  one('people-with-topics', 'People · with a row for Topics', 'ShellPeopleView', {
    ...shell,
    ...people,
    onTopics: tap,
  }),
  one('person-topics', 'One person · consent by topic', 'ShellPersonView', withGrid(grid)),
  one('person-stopped', 'One person · unsubscribed on the page', 'ShellPersonView', {
    ...withGrid(stoppedGrid),
    consent: consentRows(priyaStopped),
  }),
  ...(['tablet', 'desktop'] as const).flatMap((f) => [
    framed(f, `${f}-topics`, `Topics · ${f}`, 'ShellTopicsView', {
      ...list,
      rows: [...start, beta],
    }),
    framed(f, `${f}-topic`, `A topic · ${f}`, 'ShellTopicView', topic),
    // On a tablet or computer, opening her lands in the desk: the list with her row chosen, and her pane.
    framed(f, `${f}-person-topics`, `One person · consent by topic, ${f}`, 'ShellPeopleView', {
      ...shell,
      ...people,
      chosen: priyaId,
      person: withGrid(grid),
    }),
  ]),
];

export const topicsFlows = [
  {
    key: 'topics-and-consent',
    title: 'Topics and who agreed to which',
    steps: [
      { scene: 'people-with-topics', caption: 'People has a row for Topics.' },
      { scene: 'topics', caption: 'Each topic: how many of 300, from where, and when.' },
      { scene: 'topic-open', caption: 'Open one: who agreed, by name, and what each said.' },
      { scene: 'topic-none', caption: 'No answers yet: they show up here as people answer.' },
      { scene: 'topic-add', caption: 'She can add one of her own, with a line her people read.' },
      { scene: 'topics-removed', caption: 'Removing one can be undone.' },
      { scene: 'limits', caption: 'The most emails one person gets in a week.' },
      {
        scene: 'person-topics',
        caption: 'One person agreed to some topics, not asked about others.',
      },
    ],
  },
];
