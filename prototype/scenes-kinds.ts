// Kinds of people (C-115): People with only partners, then only the New; Lena still
// New with Reach's suggestion, the kinds open on her, just changed with Undo, and offline; Kofi New
// with nothing to go on; the inbox's kind beside each sender, its menu, only partners, and a kind
// nobody in the view is. Phone, then People and the inbox at a computer. Sample text, in English.
import en from '../apps/app/src/i18n/en.ts';
import { gridOf, STARTERS } from './consent-grid.ts';
import { kindSuggestions } from './data/kinds.ts';
import { hueFor, type Person, people as sample } from './data/people.ts';
import { everyone } from './data/roster.ts';
import { kindEn, kindOptionsEn } from './kind-words-en.ts';
import { recentFor } from './person-recent.ts';
import { one, type Scene, shell, tap } from './scene-kit.ts';
import { inboxScene as at } from './scenes-inbox-kit.ts';
import { consentRows, narrowedTo, people, person } from './scenes-list.ts';

const lena = sample[5] as Person;
const kofi = everyone.find((p) => p.name === 'Kofi Mensah') as Person;
const suggestion = kindSuggestions[0];

/** Someone in her list as their page shows them: their record over Priya's page, no merge. */
const pageOf = (p: Person) => {
  const { since, recent } = recentFor(p.name);
  return {
    ...shell,
    ...person,
    name: p.name,
    since,
    recent: recent ? { ...recent, onOpen: tap } : undefined,
    hue: hueFor(p.name),
    email: p.email,
    phone: p.phone,
    tags: p.tags,
    zone: 'Eastern Time',
    zoneFrom: en[`app.zone.${p.zone.from}`],
    consent: consentRows(p),
    grid: gridOf(p, STARTERS),
    mergeWith: undefined,
    mergeName: undefined,
    mergeEmail: undefined,
  };
};

const newKind = { id: 'new', label: kindEn('new'), options: kindOptionsEn };
const suggested = {
  ...newKind,
  suggestion: suggestion && {
    id: suggestion.id,
    kind: suggestion.kind,
    label: kindEn(suggestion.kind),
    why: suggestion.why,
  },
};
const lenaPage = { ...pageOf(lena), kind: suggested };
const candidate = kindEn('candidate');

const desktop = (scene: Scene): Scene =>
  ({
    ...scene,
    key: `${scene.key}-desktop`,
    title: `${scene.title} · computer`,
    frame: 'desktop',
  }) as Scene;

// Every list of people now says each one's kind (`contacts-and-merge`); this one shows a kind alone.
const list = one('kinds-of-people', 'Your people · only partners', 'ShellPeopleView', {
  ...shell,
  ...people,
  tag: 'kind:partner',
  ...narrowedTo(people.rows.filter((r) => r.kind === kindEn('partner'))),
});
const lenaBeside = one(
  'kinds-person',
  'Your people · Lena, New, beside the list',
  'ShellPeopleView',
  {
    ...shell,
    ...people,
    chosen: lena.id,
    person: lenaPage,
  },
);
const partners = at(
  'inbox-kind-partner',
  'Inbox · Shared, only partners',
  'inbox-shared',
  'phone',
  [{ type: 'inbox-kind', kind: 'partner' }],
);

const phone: Scene[] = [
  list,
  one('kinds-people-new', 'Your people · only the New', 'ShellPeopleView', {
    ...shell,
    ...people,
    tag: 'kind:new',
    ...narrowedTo(people.rows.filter((r) => r.kind === kindEn('new'))),
  }),
  one('kind-suggested', 'One person · New, Reach suggests Candidate', 'ShellPersonView', lenaPage),
  one('kind-picking', 'One person · what is Lena to you?', 'ShellPersonView', {
    ...lenaPage,
    kind: { ...suggested, picking: true },
  }),
  one('kind-changed', 'One person · Candidate, with Undo', 'ShellPersonView', {
    ...lenaPage,
    kind: { id: 'candidate', label: candidate, options: kindOptionsEn, changed: candidate },
  }),
  one('kind-offline', 'One person · offline, the kind only shown', 'ShellPersonView', {
    ...lenaPage,
    offline: true,
  }),
  one('kind-new', 'One person · New, nothing to go on', 'ShellPersonView', {
    ...pageOf(kofi),
    kind: newKind,
  }),
  at('inbox-kind-menu', 'Inbox · Shared, the kinds to show', 'inbox-shared', 'phone', [
    { type: 'inbox-kind-menu', open: true },
  ]),
  partners,
  at('inbox-kind-none', 'Inbox · For me, no press here', 'inbox-for-me', 'phone', [
    { type: 'inbox-kind', kind: 'press' },
  ]),
];

const wide: Scene[] = [
  desktop(list),
  desktop(lenaBeside),
  at(
    'inbox-kind-partner-desktop',
    'Inbox · computer, Shared, only partners',
    'inbox-shared',
    'desktop',
    [{ type: 'inbox-kind', kind: 'partner' }],
  ),
];

export const kindsScenes: Scene[] = [...phone, ...wide];

export const kindsFlows = [
  {
    key: 'kinds-sorting',
    title: 'Kinds of people',
    steps: [
      { scene: 'contacts-and-merge', caption: 'Each person’s kind, and a chip for each kind.' },
      { scene: 'kinds-of-people', caption: 'A chip shows one kind alone: partners.' },
      {
        scene: 'kind-suggested',
        caption: 'Lena is New: from her email, Reach suggests Candidate.',
      },
      { scene: 'kind-picking', caption: 'One tap opens every kind, and what a kind changes.' },
      { scene: 'kind-changed', caption: 'Candidate now, with Undo.' },
      { scene: 'kinds-people-new', caption: 'People shows only the New.' },
      { scene: 'inbox-shared', caption: 'The inbox says each sender’s kind.' },
      { scene: 'inbox-kind-partner', caption: 'Shared, only partners.' },
    ],
  },
];
