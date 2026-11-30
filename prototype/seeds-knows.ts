/**
 * What Reach knows, as named states (C-030): the list, nothing yet, one item, editing it, one just
 * erased (with Undo) and adding a fact. Each is built by playing real store actions.
 */
import { historyOf, totalOf } from './balance-store.ts';
import { type Action, type Page, reduce } from './store.ts';

export type KnowsState =
  | 'knows-list'
  | 'knows-empty'
  | 'knows-item'
  | 'knows-editing'
  | 'knows-erased'
  | 'knows-fact';

const K = 'prototype.group.knows';

/** The panel's words for each state. */
export const knowsStates = [
  { key: 'knows-list', label: 'prototype.state.knowsList', group: K },
  { key: 'knows-empty', label: 'prototype.state.knowsEmpty', group: K },
  { key: 'knows-item', label: 'prototype.state.knowsItem', group: K },
  { key: 'knows-editing', label: 'prototype.state.knowsEditing', group: K },
  { key: 'knows-erased', label: 'prototype.state.knowsErased', group: K },
  { key: 'knows-fact', label: 'prototype.state.knowsFact', group: K },
] as const;

const play = (page: Page, ...actions: Action[]): Page => actions.reduce(reduce, page);

/** A page for one state; `base` is the workspace with its first email sent, on Home. */
export function seedKnows(state: KnowsState, base: Page): Page {
  const list = play(base, { type: 'go', screen: 'knows' });
  const price = play(list, { type: 'knows-open', id: 'price' });
  switch (state) {
    case 'knows-list':
      return list;
    case 'knows-empty': {
      // Nothing was read yet: no website, no answers, so nothing was drawn for a read either.
      const none = { ...list, profile: null };
      return { ...none, balance: totalOf(historyOf(none)) };
    }
    case 'knows-item':
      return price;
    case 'knows-editing':
      return play(price, { type: 'knows-edit' });
    case 'knows-erased':
      return play(price, { type: 'knows-erase' });
    case 'knows-fact':
      return play(list, { type: 'knows-fact-open' });
  }
}
