/**
 * The starter playbooks (C-082) and the welcome series (C-034) as named states. Each is built by
 * playing real store actions, from the AI's busy morning (her update went, the AI sorted a week of
 * mail), or before anything went; the series' wait for money starts from her balance at zero.
 */

import { aiMorningPage } from './seeds-ai.ts';
import { seedBalance } from './seeds-balance.ts';
import { type Action, type Page, reduce } from './store.ts';

export type StarterState =
  | 'starters-list'
  | 'starters-none'
  | 'starters-triage'
  | 'starters-triage-off'
  | 'starters-check'
  | 'starters-sam'
  | 'starters-home'
  | 'welcome-ready'
  | 'welcome-email'
  | 'welcome-on'
  | 'welcome-week'
  | 'welcome-short'
  | 'welcome-sam'
  | 'welcome-off'
  | 'welcome-cannot';

const G = 'prototype.group.starters';

/** The panel's words for each state. */
export const starterStates = [
  { key: 'starters-list', label: 'prototype.state.startersList', group: G },
  { key: 'starters-none', label: 'prototype.state.startersNone', group: G },
  { key: 'starters-triage', label: 'prototype.state.startersTriage', group: G },
  { key: 'starters-triage-off', label: 'prototype.state.startersTriageOff', group: G },
  { key: 'starters-check', label: 'prototype.state.startersCheck', group: G },
  { key: 'starters-sam', label: 'prototype.state.startersSam', group: G },
  { key: 'starters-home', label: 'prototype.state.startersHome', group: G },
  { key: 'welcome-ready', label: 'prototype.state.welcomeReady', group: G },
  { key: 'welcome-email', label: 'prototype.state.welcomeEmail', group: G },
  { key: 'welcome-on', label: 'prototype.state.welcomeOn', group: G },
  { key: 'welcome-week', label: 'prototype.state.welcomeWeek', group: G },
  { key: 'welcome-short', label: 'prototype.state.welcomeShort', group: G },
  { key: 'welcome-sam', label: 'prototype.state.welcomeSam', group: G },
  { key: 'welcome-off', label: 'prototype.state.welcomeOff', group: G },
  { key: 'welcome-cannot', label: 'prototype.state.welcomeCannot', group: G },
] as const;

const keys: ReadonlySet<string> = new Set(starterStates.map((s) => s.key));

export const isStarterState = (s: string): s is StarterState => keys.has(s);

const play = (page: Page, ...actions: Action[]): Page => actions.reduce(reduce, page);

const open = (id: string): Action => ({ type: 'playbook-open', id });
const sam: Action = { type: 'sendas-viewer', viewer: 'teammate' };

/** The series turned on and a week on, from any page. */
const weekOn = (page: Page) =>
  play(page, open('welcome'), { type: 'playbook-on' }, { type: 'welcome-week' });

/** A page for one state; `base` is the workspace with her flows running, on Home. */
export function seedStarters(state: StarterState, base: Page): Page {
  const morning = aiMorningPage(base);
  const ready = play(morning, open('welcome'));
  switch (state) {
    case 'starters-list':
      return play(morning, { type: 'playbook-list' });
    case 'starters-none':
      // Her flows have run, and no mail has come in yet: nothing sorted.
      return play(base, { type: 'playbook-list' });
    case 'starters-triage':
      return play(morning, open('triage'));
    case 'starters-triage-off':
      return play(morning, { type: 'ai-switch', on: false }, open('triage'));
    case 'starters-check':
      return play(morning, open('check'));
    case 'starters-sam':
      return play(morning, sam, open('triage'));
    case 'starters-home':
      return { ...morning, screen: 'home' };
    case 'welcome-ready':
      return ready;
    case 'welcome-email':
      return play(ready, { type: 'playbook-edit', step: 'mail-2' });
    case 'welcome-on':
      return play(ready, { type: 'playbook-on' });
    case 'welcome-week':
      return weekOn(morning);
    case 'welcome-short':
      return weekOn(seedBalance('balance-zero', base));
    case 'welcome-sam':
      return play(weekOn(seedBalance('balance-zero', base)), sam);
    case 'welcome-off':
      return play(weekOn(morning), { type: 'playbook-off' });
    case 'welcome-cannot':
      return play(
        { ...morning, people: { ...morning.people, eventSource: false } },
        open('welcome'),
      );
  }
}
