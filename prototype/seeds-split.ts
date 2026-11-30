/**
 * Keeping her provider for some inboxes, as named states (C-117): on Google Workspace's domain the
 * choice with the addresses that stay, the steps, the test mail out, its failure with the fix, the
 * test through and the addresses to free up, and the route working; Microsoft 365's steps, its
 * lost test and the one sent back; Zoho Mail's steps and its lost test. Each is played from the
 * real actions, on the workspace with her address ready.
 */
import { elsewhere } from './data/domain-receive.ts';
import { splitDomains } from './data/split-delivery.ts';
import { type Action, type Page, reduce } from './store.ts';

export type SplitState =
  | 'split-delivery'
  | 'split-delivery-steps'
  | 'split-delivery-waiting'
  | 'split-delivery-failed'
  | 'split-delivery-free'
  | 'split-delivery-on'
  | 'split-delivery-microsoft'
  | 'split-delivery-microsoft-failed'
  | 'split-delivery-microsoft-returned'
  | 'split-delivery-zoho'
  | 'split-delivery-zoho-failed';

const G = 'prototype.group.domain';

/** The panel's words for each state. */
export const splitStates = [
  { key: 'split-delivery', label: 'prototype.state.splitChoice', group: G },
  { key: 'split-delivery-steps', label: 'prototype.state.splitSteps', group: G },
  { key: 'split-delivery-waiting', label: 'prototype.state.splitWaiting', group: G },
  { key: 'split-delivery-failed', label: 'prototype.state.splitFailed', group: G },
  { key: 'split-delivery-free', label: 'prototype.state.splitFree', group: G },
  { key: 'split-delivery-on', label: 'prototype.state.splitOn', group: G },
  { key: 'split-delivery-microsoft', label: 'prototype.state.splitMicrosoft', group: G },
  {
    key: 'split-delivery-microsoft-failed',
    label: 'prototype.state.splitMicrosoftFailed',
    group: G,
  },
  {
    key: 'split-delivery-microsoft-returned',
    label: 'prototype.state.splitMicrosoftReturned',
    group: G,
  },
  { key: 'split-delivery-zoho', label: 'prototype.state.splitZoho', group: G },
  { key: 'split-delivery-zoho-failed', label: 'prototype.state.splitZohoFailed', group: G },
] as const;

const KEYS = new Set<string>(splitStates.map((s) => s.key));
export const isSplitState = (state: string): state is SplitState => KEYS.has(state);

const play = (page: Page, ...actions: Action[]): Page => actions.reduce(reduce, page);

/** On her domain screen, with a domain whose mail is at a provider: keeping it is picked first. */
const named = (name: string): Action[] => [
  { type: 'go', screen: 'domain' },
  { type: 'domain-name', name },
];
const nameOf = (id: string) => splitDomains.find((d) => d.id === id)?.name ?? elsewhere.name;
const start: Action = { type: 'domain-split-start' };
const send: Action = { type: 'domain-split-send' };
const look: Action = { type: 'domain-split-look' };
const step = (n: number): Action => ({ type: 'domain-split-step', step: n });
/** Through Google's route, one step at a time, and the first test mail out. */
const google: Action[] = [...named(elsewhere.name), start, step(1), send];
/** Google sent the first back; the second came through: free up hello@ and support@. */
const came: Action[] = [...google, look, send, look];
/** Through to the test (step 3 is Microsoft's last; Zoho's stops at 2), lost: not here yet, then not all hour. */
const lost = (id: string): Action[] => [...named(nameOf(id)), start, step(2), send, look, look];

export function seedSplit(state: SplitState, ready: Page): Page {
  switch (state) {
    case 'split-delivery':
      return play(ready, ...named(elsewhere.name));
    case 'split-delivery-steps':
      return play(ready, ...named(elsewhere.name), start, step(1));
    case 'split-delivery-waiting':
      return play(ready, ...google);
    case 'split-delivery-failed':
      // Google sends the first test back: its routing setting isn't saved yet.
      return play(ready, ...google, look);
    case 'split-delivery-free':
      return play(ready, ...came);
    case 'split-delivery-on':
      return play(ready, ...came, { type: 'domain-split-freed' });
    case 'split-delivery-microsoft':
      return play(ready, ...named(nameOf('microsoft')), start, step(2));
    case 'split-delivery-microsoft-failed':
      // The connector's host was mistyped: nothing arrives within the hour, and nothing comes back.
      return play(ready, ...lost('microsoft'));
    case 'split-delivery-microsoft-returned':
      // The host fixed, the domain still Authoritative: Microsoft sends the next one back.
      return play(ready, ...lost('microsoft'), send, look);
    case 'split-delivery-zoho':
      return play(ready, ...named(nameOf('zoho')), start, step(1));
    case 'split-delivery-zoho-failed':
      return play(ready, ...lost('zoho'));
  }
}
