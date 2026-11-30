/**
 * Sam joining from Maya's invitation (C-124), on his phone: the invitation, the code to the invited
 * email, joined (her team now has him), and each way it can't be used, with the way forward. It
 * opens on Sam's side, and ends on the shared Home. Pure like the rest.
 */
import { JOIN_CODE } from './data/join.ts';
import { sam } from './data/team.ts';
import type { Page } from './store.ts';
import { reduceTeam } from './team-store.ts';

export type JoinState = 'invite' | 'code' | 'joined' | 'expired' | 'cancelled' | 'other' | 'used';

export interface Join {
  state: JoinState;
  code: string;
  wrong: boolean;
  /** He asked Maya for a new invitation. */
  asked: boolean;
  /** He already has a Reach workspace of his own: it is kept. */
  own: boolean;
}

export const noJoin: Join = { state: 'invite', code: '', wrong: false, asked: false, own: false };

export type JoinAction =
  | { type: 'join-open'; state: JoinState; own?: boolean }
  | { type: 'join-start' }
  | { type: 'join-code'; code: string }
  | { type: 'join-confirm' }
  | { type: 'join-provider' }
  | { type: 'join-ask' }
  | { type: 'join-home' };

/** He is in: the invitation is accepted once, and Maya's team lists him. */
function joined(page: Page): Page {
  const invite = page.team.invites.find((i) => i.email === sam.email);
  const team = invite ? reduceTeam(page.team, { type: 'team-accept', id: invite.id }) : page.team;
  return { ...page, team, join: { ...page.join, state: 'joined', wrong: false } };
}

export function reduceJoin(page: Page, a: JoinAction): Page {
  const j = page.join;
  switch (a.type) {
    case 'join-open':
      return {
        ...page,
        screen: 'join',
        join: { ...noJoin, state: a.state, own: a.own ?? false },
        // The page is on Sam's phone.
        sendAs: { ...page.sendAs, viewer: 'teammate' },
      };
    case 'join-start':
      return { ...page, join: { ...j, state: 'code', code: '', wrong: false } };
    case 'join-code':
      return { ...page, join: { ...j, code: a.code, wrong: false } };
    case 'join-confirm':
      return j.code === JOIN_CODE ? joined(page) : { ...page, join: { ...j, wrong: true } };
    case 'join-provider':
      return joined(page);
    case 'join-ask':
      return { ...page, join: { ...j, asked: true } };
    case 'join-home':
      return { ...page, screen: 'home' };
  }
}
