// The app's structure (plan/structure.md): the five sections with the tab bar on a phone, and the
// same screens beside the side rail on a tablet and a computer, with tasks as a centered sheet.
// The Inbox's own scenes are in scenes-inbox.ts.

import { PEOPLE } from './data/facts.ts';
import { one, type Scene, shell, tap } from './scene-kit.ts';
import { homeDay, homeMe } from './scenes-balance.ts';
import { domain } from './scenes-domain.ts';
import { inboxFlows, inboxScenes } from './scenes-inbox.ts';
import { inboxScene } from './scenes-inbox-kit.ts';
import { people, person, priyaId } from './scenes-list.ts';

type Frame = 'tablet' | 'desktop';

/** A scene at a tablet or computer width: the same view, in the frame that shows the side rail. */
const framed = (
  key: string,
  title: string,
  frame: Frame,
  view: Parameters<typeof one>[2],
  props: Record<string, unknown>,
): Scene => ({ ...one(key, title, view, props), frame }) as Scene;

export const more = {
  ...shell,
  address: 'none',
  business: 'Lumen Notes',
  onBalance: tap,
  onLines: tap,
  onKnows: tap,
  onTeam: tap,
  onPostal: tap,
  onAddress: tap,
  onBusiness: tap,
  onSettings: tap,
};

const home = {
  ...shell,
  name: 'Maya',
  today: homeDay(),
  me: homeMe,
  siteRead: true,
  emailSent: true,
  peopleCount: PEOPLE.total,
  domain: 'none',
  next: 'domain',
  onBalance: tap,
  onNext: tap,
  onPeople: tap,
};

const importTask = {
  ...shell,
  behind: people,
  task: { onSource: tap, onClose: tap },
};

const domainTask = {
  ...shell,
  behind: more,
  task: { ...domain, state: 'records', onClose: tap, onRetry: tap },
};

const phone: Scene[] = [
  inboxScene('tab-inbox', 'Inbox · nothing yet', 'inbox-nothing'),
  one('more-menu', 'More', 'ShellMoreView', more),
  one('more-address-ready', 'More · address connected', 'ShellMoreView', {
    ...more,
    address: 'ready',
  }),
  one('your-business', 'Your business', 'ShellBusinessView', {
    ...shell,
    name: 'Lumen Notes',
    line: 'Notes that sort themselves, so you can find them by asking.',
    tone: 'Warm, plain and short.',
    questions: ['Can I try it before I pay?', 'Where are my notes kept?'],
    onBack: tap,
    onReread: tap,
  }),
];

const wide: Scene[] = (['tablet', 'desktop'] as const).flatMap((f) => [
  framed(`${f}-home`, `Home · ${f}`, f, 'ShellHomeView', home),
  framed(`${f}-people-none`, `People · ${f}, nobody chosen`, f, 'ShellPeopleView', {
    ...shell,
    ...people,
  }),
  framed(`${f}-people-one`, `People · ${f}, one person chosen`, f, 'ShellPeopleView', {
    ...shell,
    ...people,
    // Her row is the chosen one, beside her page.
    chosen: priyaId,
    person: { ...person, onBack: tap },
  }),
  framed(`${f}-more`, `More · ${f}`, f, 'ShellMoreView', more),
  framed(
    `${f}-task-import`,
    `Bring in people · ${f}, a sheet over People`,
    f,
    'ShellImportTaskView',
    importTask,
  ),
  framed(
    `${f}-task-address`,
    `Your address · ${f}, a sheet over More`,
    f,
    'ShellDomainTaskView',
    domainTask,
  ),
]);

export const shellScenes: Scene[] = [...phone, ...inboxScenes, ...wide];

export const shellFlows = [
  ...inboxFlows,
  {
    key: 'around-the-sections',
    title: 'Around the five sections',
    steps: [
      { scene: 'home-next-steps', caption: 'Home, with the tab bar under it.' },
      { scene: 'contacts-and-merge', caption: 'People: her list, with who agreed.' },
      { scene: 'tab-inbox', caption: 'Inbox: her views, and what will land in them.' },
      // Reaches' tab opens its top screen, as the build does (SEND-18): no placeholder of its own.
      { scene: 'send-entry', caption: 'Reaches: what to tell people, and what she has told them.' },
      { scene: 'more-menu', caption: 'More: Balance, Your address, Your business, Settings.' },
      { scene: 'your-business', caption: 'Your business, with a way to read the website again.' },
    ],
  },
  {
    key: 'tablet-and-computer',
    title: 'On a tablet and a computer',
    steps: [
      { scene: 'tablet-home', caption: 'The side rail replaces the tab bar.' },
      { scene: 'tablet-people-none', caption: 'People: the list, and a hint until she picks one.' },
      { scene: 'tablet-people-one', caption: 'One person chosen, beside the list.' },
      { scene: 'tablet-task-import', caption: 'A task opens as a centered sheet.' },
      { scene: 'desktop-people-one', caption: 'On a computer the rail is wide, with her balance.' },
    ],
  },
];
