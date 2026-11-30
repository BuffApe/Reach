/**
 * Sam's own workspace as a page of its own (C-126): Okafor Studio, which his own sign-up made weeks
 * before Maya's invitation. His site is read and his first email went; nobody is in yet, and he is
 * its Owner. Everything else is empty, so every screen shows his workspace, never Maya's.
 */
import { noAlerts } from './alerts-store.ts';
import { noFunds } from './balance-store.ts';
import { ownProfile, ownSite } from './data/join.ts';
import { siteReadCostCents, starterBalanceCents } from './data/maya.ts';
import { sam } from './data/team.ts';
import { noDomain } from './domain-store.ts';
import { noForward } from './forward-store.ts';
import { noInbox } from './inbox-store.ts';
import { noJoin } from './join-store.ts';
import { noKinds } from './kinds-store.ts';
import { noKnows } from './knows-store.ts';
import { noLines } from './lines-store.ts';
import { noPeople } from './people-store.ts';
import { noReaches } from './reaches-page.ts';
import { noSend } from './send-store.ts';
import { noSendAs } from './sendas-store.ts';
import type { Page } from './store.ts';
import { noStripe } from './stripe-store.ts';
import { noTeam } from './team-store.ts';
import { noTopics } from './topics-store.ts';

/** Sam, the Owner of his own. */
const owner = { id: 'okafor-owner', name: sam.name, email: sam.email, role: 'owner' as const };

/** His own workspace's page, on the same phone (its look, network and moment are the page's). */
export function ownPage(page: Page): Page {
  return {
    ...page,
    screen: 'home',
    email: sam.email,
    url: ownSite.url,
    unreadable: false,
    reading: false,
    profile: ownProfile,
    firstEmail: { status: 'sent', sentAt: ownSite.firstEmailAt },
    balance: starterBalanceCents - siteReadCostCents,
    fault: false,
    people: noPeople,
    domain: noDomain,
    lines: noLines,
    inbox: { ...noInbox, as: 'sam' },
    knows: noKnows,
    team: { ...noTeam, members: [owner] },
    // His phone, in a workspace he owns.
    sendAs: { ...noSendAs, viewer: 'owner' },
    alerts: noAlerts,
    join: noJoin,
    stripe: noStripe,
    kinds: noKinds,
    forward: noForward,
    topics: noTopics,
    send: noSend,
    reaches: noReaches,
    funds: noFunds,
    rereading: false,
    sent: [],
  };
}
