/**
 * Kinds of people as named states (C-115): Lena still New with the AI's suggestion waiting, the
 * kinds open on her, her kind just changed with Undo, People showing only the New, and the inbox's
 * Shared showing only partners. Each is played from the real actions.
 */
import { people } from './data/people.ts';
import { type Action, type Page, reduce } from './store.ts';

export type KindsState =
  | 'kind-suggested'
  | 'kind-picking'
  | 'kind-changed'
  | 'kinds-people-new'
  | 'inbox-kind-partner';

const P = 'prototype.group.people';

/** The panel's words for each state. */
export const kindsStates = [
  { key: 'kind-suggested', label: 'prototype.state.kindSuggested', group: P },
  { key: 'kind-picking', label: 'prototype.state.kindPicking', group: P },
  { key: 'kind-changed', label: 'prototype.state.kindChanged', group: P },
  { key: 'kinds-people-new', label: 'prototype.state.kindsPeopleNew', group: P },
  { key: 'inbox-kind-partner', label: 'prototype.state.inboxKindPartner', group: P },
] as const;

const KEYS = new Set<string>(kindsStates.map((s) => s.key));
export const isKindsState = (state: string): state is KindsState => KEYS.has(state);

const play = (page: Page, ...actions: Action[]): Page => actions.reduce(reduce, page);

/** Lena: in her beta list, nobody has sorted her yet, and her email reads like a candidate's. */
export const LENA = people[5]?.id ?? '';

/** A page for one state, from the morning after her update: everyone in, the inbox on Shared. */
export function seedKinds(state: KindsState, morning: Page): Page {
  const lena = play({ ...morning, screen: 'people' }, { type: 'people-open', id: LENA });
  switch (state) {
    case 'kind-suggested':
      return lena;
    case 'kind-picking':
      return play(lena, { type: 'kinds-pick', open: true });
    case 'kind-changed':
      return play(lena, { type: 'kinds-set', id: LENA, kind: 'candidate' });
    case 'kinds-people-new':
      return play({ ...morning, screen: 'people' }, { type: 'people-tag', tag: 'kind:new' });
    case 'inbox-kind-partner':
      return play(morning, { type: 'inbox-kind', kind: 'partner' });
  }
}
