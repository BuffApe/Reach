/**
 * Team as named states (C-072): just her, inviting, invite sent, Sam waiting, Sam on the team,
 * Sam's role and Sam removed (with Undo). Each is built by playing real store actions.
 */
import { sam } from './data/team.ts';
import { type Action, type Page, reduce } from './store.ts';

export type TeamState =
  | 'team-alone'
  | 'team-invite'
  | 'team-sent'
  | 'team-pending'
  | 'team-with-sam'
  | 'team-person'
  | 'team-removed';

const T = 'prototype.group.team';

/** The panel's words for each state. */
export const teamStates = [
  { key: 'team-alone', label: 'prototype.state.teamAlone', group: T },
  { key: 'team-invite', label: 'prototype.state.teamInvite', group: T },
  { key: 'team-sent', label: 'prototype.state.teamSent', group: T },
  { key: 'team-pending', label: 'prototype.state.teamPending', group: T },
  { key: 'team-with-sam', label: 'prototype.state.teamWithSam', group: T },
  { key: 'team-person', label: 'prototype.state.teamPerson', group: T },
  { key: 'team-removed', label: 'prototype.state.teamRemoved', group: T },
] as const;

const play = (page: Page, ...actions: Action[]): Page => actions.reduce(reduce, page);

/** A page for one state; `base` is the workspace with its first email sent, on Home. */
export function seedTeam(state: TeamState, base: Page): Page {
  const alone = play(base, { type: 'go', screen: 'team' });
  const inviting = play(
    alone,
    { type: 'team-invite' },
    { type: 'team-email', email: sam.email },
    { type: 'team-send' },
  );
  const pending = play(inviting, { type: 'go', screen: 'team' });
  const joined = play(pending, { type: 'team-accept', id: 'invite-1' });
  const person = play(joined, { type: 'team-open', id: 'member-2' });
  switch (state) {
    case 'team-alone':
      return alone;
    case 'team-invite':
      return play(alone, { type: 'team-invite' });
    case 'team-sent':
      return inviting;
    case 'team-pending':
      return pending;
    case 'team-with-sam':
      return joined;
    case 'team-person':
      return person;
    case 'team-removed':
      return play(person, { type: 'team-remove', id: 'member-2' });
  }
}
