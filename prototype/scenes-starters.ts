// The two starter playbooks (C-082), on from the first day: the list with what each did, Inbox
// triage before any mail, on a busy week and with the AI switched off, Check before send with its
// checks, both as Sam sees them, Home's line "Your inbox is being sorted", and offline, loading and
// didn't load; on a phone and at 1440. Each playbook scene is a named state played through the
// store and put into words as the prototype's app does (`starters.ts`), in English.
import { PEOPLE } from './data/facts.ts';
import { type Scene, shell, tap, type ViewName } from './scene-kit.ts';
import { homeDay, homeMe } from './scenes-balance.ts';
import { commonFor } from './scenes-inbox-kit.ts';
import { listPropsOf, playbookPropsOf } from './scenes-starters-props.ts';
import type { Common } from './screen-common.ts';
import { type State, seed } from './seeds.ts';
import { homeStarters } from './starters.ts';
import { type Action, type Page, reduce } from './store.ts';

export type Frame = 'phone' | 'tablet' | 'desktop';

/** A state, with any actions after it. */
export const pageOf = (state: State, ...more: Action[]): Page => more.reduce(reduce, seed(state));

/**
 * A scene of the playbooks list or one playbook from a page, its props said as the prototype's
 * app says them (`scenes-starters-props.ts`); `load` and `offline` give its loading, didn't load and offline versions.
 */
export function playbookScene(
  key: string,
  title: string,
  page: Page,
  frame: Frame = 'phone',
  look: Partial<Pick<Common, 'load' | 'offline'>> = {},
): Scene {
  const c = { ...commonFor(), ...look };
  const list = page.screen === 'playbooks';
  const view: ViewName = list ? 'ShellPlaybooksView' : 'ShellPlaybookView';
  const own = list
    ? { ...listPropsOf(page, c), load: c.load, offline: c.offline, onBack: tap, onRetry: tap }
    : playbookPropsOf(page, c);
  return {
    key,
    title,
    surface: 'app',
    ...(frame === 'phone' ? {} : { frame }),
    view,
    props: { ...shell, balance: c.money(page.balance), onClose: tap, ...own },
  } as unknown as Scene;
}

/** A scene and its loading, didn't load and offline versions. */
export const withLooks = (key: string, title: string, page: Page): Scene[] => [
  playbookScene(key, title, page),
  playbookScene(`${key}-loading`, `${title} · loading`, page, 'phone', { load: 'loading' }),
  playbookScene(`${key}-error`, `${title} · didn't load`, page, 'phone', { load: 'error' }),
  playbookScene(`${key}-offline`, `${title} · offline`, page, 'phone', { offline: true }),
];

const T = 'Starter playbooks';
const morning = () => seed('starters-list');
const open = (id: string): Action => ({ type: 'playbook-open', id });

/** Home's starters line for a page, as the prototype's app says it. */
const lineOf = (page: Page) => {
  const s = homeStarters(page, commonFor(), tap, true).starters;
  // With the AI off, Maya's way on is the fix ("Turn it on"), never "See how" (PLAY-23).
  return { line: s?.line ?? '', off: s?.off ?? false, ...(s?.action ? { action: s.action } : {}) };
};

/** Home once setup is done, with the starters' line: Maya's, a day into the AI's week. */
const home = (page: Page) => ({
  ...shell,
  balance: commonFor().money(page.balance),
  name: 'Maya',
  today: homeDay('2026-11-19T15:00:00Z'),
  me: homeMe,
  siteRead: true,
  emailSent: true,
  peopleCount: PEOPLE.total,
  domain: 'ready',
  next: 'update',
  onBalance: tap,
  onNext: tap,
  onPeople: tap,
  starters: lineOf(page),
  onStarters: tap,
});
const homeScene = (key: string, title: string, props: object, frame: Frame = 'phone'): Scene =>
  ({
    key,
    title: `${T} · ${title}`,
    surface: 'app',
    ...(frame === 'phone' ? {} : { frame }),
    view: 'ShellHomeView',
    props: { onBack: tap, onRetry: tap, ...props },
  }) as unknown as Scene;

const homeOn = home(seed('starters-home'));

export const starterScenes: Scene[] = [
  // Loading and didn't load are the Playbooks page's own (`playbook-frame-loading`, `-error`).
  playbookScene('playbooks-starters', `${T} · the two on from the first day`, morning()),
  playbookScene(
    'playbooks-starters-offline',
    `${T} · the two on from the first day · offline`,
    morning(),
    'phone',
    { offline: true },
  ),
  playbookScene('playbooks-starters-none', `${T} · before any mail`, seed('starters-none')),
  playbookScene('playbooks-triage', `${T} · Inbox triage, a busy week`, seed('starters-triage')),
  playbookScene(
    'playbooks-triage-none',
    `${T} · Inbox triage, before any mail`,
    pageOf('starters-none', open('triage')),
  ),
  playbookScene(
    'playbooks-triage-off',
    `${T} · Inbox triage, the AI switched off`,
    seed('starters-triage-off'),
  ),
  playbookScene(
    'playbooks-triage-sam',
    `${T} · Inbox triage, as Sam sees it`,
    seed('starters-sam'),
  ),
  playbookScene('playbooks-check', `${T} · Check before send, its checks`, seed('starters-check')),
  playbookScene(
    'playbooks-check-sam',
    `${T} · Check before send, as Sam sees it`,
    pageOf('starters-sam', open('check')),
  ),
  playbookScene(
    'playbooks-check-stricter',
    `${T} · Check before send, at most three a week`,
    pageOf('starters-check', { type: 'topics-limit', limit: 3 }),
  ),
  homeScene('playbooks-home-none', 'Home, your inbox is being sorted', home(seed('starters-none'))),
  homeScene('playbooks-home', 'Home, a week of sorting', homeOn),
  homeScene('playbooks-home-off', 'Home, the AI switched off', home(seed('starters-triage-off'))),
  playbookScene(
    'playbooks-desktop',
    `${T} · computer, Inbox triage beside the list`,
    seed('starters-triage'),
    'desktop',
  ),
  playbookScene(
    'playbooks-desktop-check',
    `${T} · computer, Check before send beside the list`,
    seed('starters-check'),
    'desktop',
  ),
  homeScene('playbooks-desktop-home', 'computer, Home', homeOn, 'desktop'),
];

const step = (scene: string, caption: string) => ({ scene, caption });

export const starterFlows = [
  {
    key: 'playbooks-starters-flow',
    title: 'The two playbooks on from the first day',
    steps: [
      step('playbooks-home-none', 'Setup ends with two playbooks on: Home says so in a line.'),
      step('playbooks-starters', 'Both run, each with what it did.'),
      step('playbooks-triage-none', 'Before any mail: nothing sorted, nothing spent.'),
      step('playbooks-triage', 'A week of mail: sorted, drafted, its cost, each kind’s dial.'),
      step('playbooks-check', 'Every send checked; the law’s checks are always on.'),
      step('playbooks-check-stricter', 'She lowers the weekly limit, which makes it stricter.'),
      step('playbooks-triage-off', 'The AI switched off: triage says it is off, and who did it.'),
      step('playbooks-home-off', 'Home says the same. Every send is still checked.'),
      step('playbooks-triage-sam', 'Sam sees it all, and who changes it.'),
      step('playbooks-desktop', 'On a computer, the desk: the list beside the playbook.'),
    ],
  },
];
