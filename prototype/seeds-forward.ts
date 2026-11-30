/**
 * Keep using Gmail or Outlook as named states (C-099): the providers to pick from, Gmail's three
 * steps waiting for its confirmation, its code caught, the test back, and the line kept on Lines.
 * Each is played from the real actions, on the workspace with her address ready.
 */
import { forwarded } from './data/forward.ts';
import { type Action, type Page, reduce } from './store.ts';

export type ForwardState =
  | 'forward-pick'
  | 'forward-steps'
  | 'forward-code'
  | 'forward-works'
  | 'forward-kept';

const G = 'prototype.group.domain';

/** The panel's words for each state. */
export const forwardStates = [
  { key: 'forward-pick', label: 'prototype.state.forwardPick', group: G },
  { key: 'forward-steps', label: 'prototype.state.forwardSteps', group: G },
  { key: 'forward-code', label: 'prototype.state.forwardCode', group: G },
  { key: 'forward-works', label: 'prototype.state.forwardWorks', group: G },
  { key: 'forward-kept', label: 'prototype.state.forwardKept', group: G },
] as const;

const KEYS = new Set<string>(forwardStates.map((s) => s.key));
export const isForwardState = (state: string): state is ForwardState => KEYS.has(state);

const play = (page: Page, ...actions: Action[]): Page => actions.reduce(reduce, page);

/** From Lines: add an address, keep using Gmail, and her Gmail address typed. */
const GMAIL: Action[] = [
  { type: 'go', screen: 'lines' },
  { type: 'lines-choose', open: true },
  { type: 'lines-forward' },
  { type: 'forward-provider', provider: forwarded.provider },
  { type: 'forward-from', from: forwarded.from },
];

export function seedForward(state: ForwardState, ready: Page): Page {
  switch (state) {
    case 'forward-pick':
      return play(ready, { type: 'go', screen: 'lines' }, { type: 'lines-forward' });
    case 'forward-steps':
      return play(ready, ...GMAIL);
    case 'forward-code':
      return play(ready, ...GMAIL, { type: 'forward-confirmation' });
    case 'forward-works':
      return play(ready, ...GMAIL, { type: 'forward-confirmation' }, { type: 'forward-test' });
    case 'forward-kept':
      return play(
        ready,
        ...GMAIL,
        { type: 'forward-confirmation' },
        { type: 'forward-test' },
        { type: 'forward-keep' },
      );
  }
}
