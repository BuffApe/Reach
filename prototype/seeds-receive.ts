/**
 * Her own domain receives, as named states (C-101): its record to add, wrong after an hour,
 * receiving, catching the rest and receiving on a subdomain; and a domain that gets mail at Google
 * Workspace today, from the choice through the warning and the record that replaces Google's to
 * receiving. Each is played from the real actions, on the workspace with her address ready.
 */
import { elsewhere } from './data/domain-receive.ts';
import { domain as sample } from './data/people.ts';
import { type Action, type Page, reduce } from './store.ts';

export type ReceiveState =
  | 'domain-receives-pending'
  | 'domain-receives-wrong'
  | 'domain-receives-on'
  | 'domain-receives-catch-all'
  | 'domain-receives-subdomain-on'
  | 'domain-receives-elsewhere'
  | 'domain-receives-elsewhere-move'
  | 'domain-receives-elsewhere-records'
  | 'domain-receives-elsewhere-on';

const G = 'prototype.group.domain';

/** The panel's words for each state. */
export const receiveStates = [
  { key: 'domain-receives-pending', label: 'prototype.state.domainReceivesPending', group: G },
  { key: 'domain-receives-wrong', label: 'prototype.state.domainReceivesWrong', group: G },
  { key: 'domain-receives-on', label: 'prototype.state.domainReceives', group: G },
  { key: 'domain-receives-catch-all', label: 'prototype.state.domainReceivesCatchAll', group: G },
  {
    key: 'domain-receives-subdomain-on',
    label: 'prototype.state.domainReceivesSubdomain',
    group: G,
  },
  { key: 'domain-receives-elsewhere', label: 'prototype.state.domainReceivesElsewhere', group: G },
  { key: 'domain-receives-elsewhere-move', label: 'prototype.state.domainReceivesMove', group: G },
  {
    key: 'domain-receives-elsewhere-records',
    label: 'prototype.state.domainReceivesReplace',
    group: G,
  },
  { key: 'domain-receives-elsewhere-on', label: 'prototype.state.domainReceivesMoved', group: G },
] as const;

const KEYS = new Set<string>(receiveStates.map((s) => s.key));
export const isReceiveState = (state: string): state is ReceiveState => KEYS.has(state);

const play = (page: Page, ...actions: Action[]): Page => actions.reduce(reduce, page);

/** On her domain screen, with her name for it: a name with mail elsewhere picks a subdomain first. */
const named = (name: string): Action[] => [
  { type: 'go', screen: 'domain' },
  { type: 'domain-name', name },
];
const start: Action = { type: 'domain-receive-start' };
const check: Action = { type: 'domain-check' };
const subdomain: Action = { type: 'domain-receive-way', way: 'subdomain' };
/** Google's domain, moved anyway: all of it, the warning, and "Yes, show me the record". */
const moved: Action[] = [
  ...named(elsewhere.name),
  { type: 'domain-receive-way', way: 'domain' },
  start,
  { type: 'domain-receive-confirm' },
];

export function seedReceive(state: ReceiveState, ready: Page): Page {
  switch (state) {
    case 'domain-receives-pending':
      return play(ready, ...named(sample.name), start);
    case 'domain-receives-wrong':
      // The slow name: not seen at the first check, pointing elsewhere at the hour.
      return play(ready, ...named(sample.slowName), start, check, check);
    case 'domain-receives-on':
      return play(ready, ...named(sample.name), start, check);
    case 'domain-receives-catch-all':
      return play(ready, ...named(sample.name), start, check, {
        type: 'domain-receive-catch-all',
        on: true,
      });
    case 'domain-receives-subdomain-on':
      return play(ready, ...named(sample.name), subdomain, start, check);
    case 'domain-receives-elsewhere':
      return play(ready, ...named(elsewhere.name));
    case 'domain-receives-elsewhere-move':
      return play(
        ready,
        ...named(elsewhere.name),
        { type: 'domain-receive-way', way: 'domain' },
        start,
      );
    case 'domain-receives-elsewhere-records':
      return play(ready, ...moved);
    case 'domain-receives-elsewhere-on':
      // Google's record is still there at the first look; deleted, mail comes in.
      return play(ready, ...moved, check, check);
  }
}
