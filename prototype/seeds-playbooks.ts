/**
 * Ready-made playbooks as named states (C-033). Each is built by playing real store actions, from
 * the workspace with her people in, her address connected and her flows running.
 */
import { playbookSentence, shared, unreadableSentence } from './data/playbooks-own.ts';
import {
  type FounderState,
  founderStates,
  isFounderState,
  seedFounders,
} from './seeds-founders.ts';
import {
  isStarterState,
  type StarterState,
  seedStarters,
  starterStates,
} from './seeds-starters.ts';
import { type Action, type Page, reduce } from './store.ts';

export type PlaybooksState =
  | 'playbooks-list'
  | 'playbook-ready'
  | 'playbook-email'
  | 'playbook-on'
  | 'playbook-week'
  | 'playbook-home'
  | 'playbook-off'
  | 'playbook-link'
  | 'playbook-shared'
  | 'playbook-sentence'
  | 'playbook-trigger'
  | 'playbook-cannot'
  | 'playbook-later';

const G = 'prototype.group.playbooks';

/** The panel's words for each state. */
export const playbooksStates = [
  { key: 'playbooks-list', label: 'prototype.state.playbooksList', group: G },
  { key: 'playbook-ready', label: 'prototype.state.playbookReady', group: G },
  { key: 'playbook-email', label: 'prototype.state.playbookEmail', group: G },
  { key: 'playbook-on', label: 'prototype.state.playbookOn', group: G },
  { key: 'playbook-week', label: 'prototype.state.playbookWeek', group: G },
  { key: 'playbook-home', label: 'prototype.state.playbookHome', group: G },
  { key: 'playbook-off', label: 'prototype.state.playbookOff', group: G },
  { key: 'playbook-link', label: 'prototype.state.playbookLink', group: G },
  { key: 'playbook-shared', label: 'prototype.state.playbookShared', group: G },
  { key: 'playbook-sentence', label: 'prototype.state.playbookSentence', group: G },
  { key: 'playbook-trigger', label: 'prototype.state.playbookTrigger', group: G },
  { key: 'playbook-cannot', label: 'prototype.state.playbookCannot', group: G },
  { key: 'playbook-later', label: 'prototype.state.playbookLater', group: G },
] as const;

const keys: ReadonlySet<string> = new Set(playbooksStates.map((s) => s.key));

export const isPlaybooksState = (s: string): s is PlaybooksState => keys.has(s);

const play = (page: Page, ...actions: Action[]): Page => actions.reduce(reduce, page);

/** Trial ended, with a month off picked for its second email: that needs a yes to offers first. */
const monthOff: Action[] = [
  { type: 'playbook-open', id: 'trial-ending' },
  { type: 'playbook-choose', step: 'offer', option: 'month' },
];

/** A sentence, said and turned into steps (or not). */
const said = (base: Page, text: string) =>
  play(
    base,
    { type: 'playbook-sentence-new' },
    { type: 'playbook-sentence', text },
    { type: 'playbook-make' },
  );

/**
 * A page for one state; `base` is the workspace with her flows running, on Home. The playbook J4
 * turns on is the welcome series, which took in the first-week check-in as its third email, and
 * the one that can't turn on yet is Trial ended with its month off picked (PLAY-06).
 */
export function seedPlaybooks(state: PlaybooksState, base: Page): Page {
  const open = play(base, { type: 'playbook-open', id: 'welcome' });
  const on = play(open, { type: 'playbook-on' });
  const week = play(on, { type: 'welcome-week' });
  const link = play(base, { type: 'playbook-shared-new' });
  switch (state) {
    case 'playbooks-list':
      return play(base, { type: 'playbook-list' });
    case 'playbook-ready':
      return open;
    case 'playbook-email':
      return play(open, { type: 'playbook-edit', step: 'mail-3' });
    case 'playbook-on':
      return on;
    case 'playbook-week':
      return week;
    case 'playbook-home':
      return play(week, { type: 'go', screen: 'home' });
    case 'playbook-off':
      return play(week, { type: 'playbook-off' });
    case 'playbook-link':
      return play(link, { type: 'playbook-link', text: shared.link });
    case 'playbook-shared':
      return play(
        link,
        { type: 'playbook-link', text: shared.link },
        { type: 'playbook-link-open' },
      );
    case 'playbook-sentence':
      return said(base, playbookSentence);
    case 'playbook-trigger':
      return said(base, unreadableSentence);
    case 'playbook-cannot':
      return play(base, ...monthOff);
    case 'playbook-later':
      return play(base, { type: 'playbook-open', id: 'missed' });
  }
}

/**
 * What `seeds.ts` needs, in one name: the panel's states, which they are, and a page for one. The
 * starters' and the welcome series' states (C-082, C-034) are their own file's.
 */
export const playbookSeeds = {
  // The founders' playbooks (C-035 to C-037) are `seeds-founders.ts`'.
  states: [...playbooksStates, ...starterStates, ...founderStates],
  is: (s: string): s is PlaybooksState | StarterState | FounderState =>
    isPlaybooksState(s) || isStarterState(s) || isFounderState(s),
  seed: (state: PlaybooksState | StarterState | FounderState, base: Page): Page =>
    isFounderState(state)
      ? seedFounders(state, base)
      : isStarterState(state)
        ? seedStarters(state, base)
        : seedPlaybooks(state, base),
};
