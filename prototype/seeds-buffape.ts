/**
 * BuffApe's own workspace as named states (C-087): the page its seed makes (its site read and its
 * first email sent, its lines on two domains, a team of four, nobody in its list yet), from each
 * phone, with a record broken on its product's domain, and before its domains. Each is built by
 * playing real store actions on that page.
 */
import { noAlerts } from './alerts-store.ts';
import { noFunds } from './balance-store.ts';
import { bxProduct, bxProfile, bxSite, bxTeam } from './data/buffape.ts';
import { siteReadCostCents, starterBalanceCents } from './data/maya.ts';
import { noDomain } from './domain-store.ts';
import { noForward } from './forward-store.ts';
import { noInbox } from './inbox-store.ts';
import { noJoin } from './join-store.ts';
import { noKinds } from './kinds-store.ts';
import { noKnows } from './knows-store.ts';
import { noLines } from './lines-store.ts';
import { noPeople } from './people-store.ts';
import { noPrivacy } from './privacy-store.ts';
import { noReaches } from './reaches-page.ts';
import { noSend } from './send-store.ts';
import { noSendAs } from './sendas-store.ts';
import { type Action, blank, type Page, reduce } from './store.ts';
import { noStripe } from './stripe-store.ts';
import { noTeam } from './team-store.ts';
import { noTopics } from './topics-store.ts';
import { noWorkspaces } from './workspaces-store.ts';

export type BuffApeState =
  | 'buffape-home'
  | 'buffape-lines'
  | 'buffape-mate'
  | 'buffape-watcher'
  | 'buffape-held'
  | 'buffape-empty';

const G = 'prototype.group.buffape';

/** The panel's words for each state. */
export const buffapeStates = [
  { key: 'buffape-home', label: 'prototype.state.bxHome', group: G },
  { key: 'buffape-lines', label: 'prototype.state.bxLines', group: G },
  { key: 'buffape-mate', label: 'prototype.state.bxMate', group: G },
  { key: 'buffape-watcher', label: 'prototype.state.bxWatcher', group: G },
  { key: 'buffape-held', label: 'prototype.state.bxHeld', group: G },
  { key: 'buffape-empty', label: 'prototype.state.bxEmpty', group: G },
] as const;

const KEYS: ReadonlySet<string> = new Set(buffapeStates.map((s) => s.key));
export const isBuffApeState = (state: string): state is BuffApeState => KEYS.has(state);

/**
 * BuffApe's workspace as its seed makes it, on the owner's phone: the site read and the first email
 * sent from the starter credit, both domains ready, the team of four, and nothing else yet (no
 * people, no mail), so every screen shows BuffApe's and none of Maya's.
 */
export const buffapePage: Page = {
  ...blank,
  screen: 'home',
  signedIn: true,
  email: bxTeam[0]?.email ?? '',
  url: bxSite.url,
  profile: bxProfile,
  firstEmail: { status: 'sent', sentAt: bxSite.firstEmailAt },
  balance: starterBalanceCents - siteReadCostCents,
  people: noPeople,
  domain: { ...noDomain, name: bxProduct.name, status: 'ready' },
  lines: { ...noLines, set: 'buffape' },
  inbox: noInbox,
  knows: noKnows,
  team: { ...noTeam, members: bxTeam },
  sendAs: noSendAs,
  alerts: noAlerts,
  join: noJoin,
  workspaces: noWorkspaces,
  stripe: noStripe,
  kinds: noKinds,
  forward: noForward,
  topics: noTopics,
  send: noSend,
  reaches: noReaches,
  funds: noFunds,
  privacy: noPrivacy,
  sent: [],
};

const play = (page: Page, ...actions: Action[]): Page => actions.reduce(reduce, page);
const lines: Action = { type: 'go', screen: 'lines' };

/** A page for one state, fresh each time it is picked. */
export function seedBuffApe(state: BuffApeState): Page {
  switch (state) {
    case 'buffape-home':
      return buffapePage;
    case 'buffape-lines':
      return play(buffapePage, lines);
    case 'buffape-mate':
      return play(buffapePage, { type: 'buffape-phone', member: 'bx-nia' }, lines);
    case 'buffape-watcher':
      return play(buffapePage, { type: 'buffape-phone', member: 'bx-helen' }, lines);
    case 'buffape-held':
      return play(buffapePage, { type: 'buffape-break' }, lines);
    case 'buffape-empty':
      // Before its domains: Reach's shared address only, as the seed's first step leaves it.
      return play({ ...buffapePage, domain: { ...noDomain } }, lines);
  }
}
