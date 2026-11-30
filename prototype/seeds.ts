/**
 * The prototype's named states: a fresh page for each, the screen it opens on, and the labels the
 * panel lists. The start is the app's first screen: signed out, at "Get started". English and
 * Spanish are the panel's language choice (the look), so every state shows in both.
 */
import { BALANCE } from './data/facts.ts';
import { SENDS_MILLI, sendEntries } from './data/ledger.ts';
import {
  answers,
  maya,
  site,
  siteProfile,
  siteReadCostCents,
  starterBalanceCents,
} from './data/maya.ts';
import { sendsSoFar } from './data/sends.ts';
import { BEFORE_ADDRESS, connectAddress } from './seeds-address.ts';
import { type BalanceState, balanceStates, seedBalance } from './seeds-balance.ts';
import { flowsStates, playbookSeeds, type ReachesState, seedFlows } from './seeds-flows.ts';
import { type InboxState, inboxStates, isInboxState, seedInbox } from './seeds-inbox.ts';
import { type KnowsState, knowsStates, seedKnows } from './seeds-knows.ts';
import { isLaterState, type LaterState, laterStates, seedLater } from './seeds-later.ts';
import { type PeopleState, peopleStates, seedPeople, withPeople } from './seeds-people.ts';
import { type SendState, seedSend, sendStates } from './seeds-send.ts';
import { isSendAsState, type SendAsState, seedSendAs, sendAsStates } from './seeds-sendas.ts';
import { isStripeState, type StripeState, seedStripe, stripeStates } from './seeds-stripe.ts';
import { seedTeam, type TeamState, teamStates } from './seeds-team.ts';
import { seedTopics, type TopicsState, topicsStates } from './seeds-topics.ts';
import { blank, type Page, type Profile } from './store.ts';

/** The states the panel offers: milestone 1's here, milestone 2's in `seeds-people.ts`. */
export type State =
  | 'signed-out'
  | 'empty'
  | 'site-read'
  | 'site-unreadable'
  | 'first-email-sent'
  | 'first-email-delivered'
  | 'error'
  | 'offline'
  | 'slow'
  | SectionState
  | BalanceState
  | KnowsState
  | InboxState
  | TeamState
  | SendAsState
  | SendState
  | ReachesState
  | TopicsState
  | PeopleState
  | StripeState
  | LaterState;

/** The sections a person can open from the tab bar or the side rail. */
export type SectionState =
  | 'section-inbox'
  | 'section-reaches'
  | 'section-more'
  | 'section-balance'
  | 'section-business';

/** Section state to the screen it opens on. */
const SECTION_SCREEN = {
  'section-inbox': 'inbox',
  'section-reaches': 'reaches',
  'section-more': 'more',
  'section-balance': 'balance',
  'section-business': 'business',
} as const;

/** The state the prototype opens on. */
export const START: State = 'signed-out';

/** The panel's words for each state. */
export const states = [
  { key: 'signed-out', label: 'prototype.state.signedOut', group: 'prototype.group.door' },
  { key: 'empty', label: 'prototype.state.empty', group: 'prototype.group.new' },
  { key: 'site-read', label: 'prototype.state.siteRead', group: 'prototype.group.new' },
  { key: 'site-unreadable', label: 'prototype.state.siteUnreadable', group: 'prototype.group.new' },
  {
    key: 'first-email-sent',
    label: 'prototype.state.firstEmailSent',
    group: 'prototype.group.new',
  },
  {
    key: 'first-email-delivered',
    label: 'prototype.state.firstEmailDelivered',
    group: 'prototype.group.new',
  },
  { key: 'section-inbox', label: 'prototype.state.inbox', group: 'prototype.group.sections' },
  { key: 'section-reaches', label: 'prototype.state.reaches', group: 'prototype.group.sections' },
  { key: 'section-more', label: 'prototype.state.more', group: 'prototype.group.sections' },
  { key: 'section-balance', label: 'prototype.state.balance', group: 'prototype.group.sections' },
  { key: 'section-business', label: 'prototype.state.business', group: 'prototype.group.sections' },
  ...balanceStates,
  ...knowsStates,
  ...inboxStates,
  ...teamStates,
  ...sendAsStates,
  ...sendStates,
  ...flowsStates,
  ...playbookSeeds.states,
  ...topicsStates,
  ...peopleStates,
  ...stripeStates,
  ...laterStates,
  { key: 'error', label: 'prototype.state.error', group: 'prototype.group.wrong' },
  { key: 'offline', label: 'prototype.state.offline', group: 'prototype.group.wrong' },
  { key: 'slow', label: 'prototype.state.slow', group: 'prototype.group.wrong' },
] as const;

/** Maya, signed in, with the $2.00 starter credit and nothing else yet. */
const signedIn: Page = {
  ...blank,
  signedIn: true,
  email: maya.email,
  balance: starterBalanceCents,
};

const read: Profile = { ...siteProfile, source: 'website' };

/** The same workspace once her site is read: the read is drawn from the starter credit. */
const afterRead: Page = {
  ...signedIn,
  url: site.url,
  profile: read,
  balance: starterBalanceCents - siteReadCostCents,
};

/** The workspace once the first email is sent, before anyone is in and before anything else went. */
const startBase: Page = {
  ...afterRead,
  screen: 'home',
  firstEmail: { status: 'sent', sentAt: '2026-11-14T14:02:00Z' },
};

/** Everyone in her list as they came in, before her address is connected: nothing has gone to them. */
const peopleIn: Page = withPeople(startBase);

const connected: Page = connectAddress(peopleIn);

/**
 * Where the sections begin: everyone in her list, her address connected, and her flows and codes
 * have run since, so their sends are on the page and their lines in the history; the balance is
 * its total.
 */
const sentBase: Page = {
  ...connected,
  screen: 'home',
  balance: BALANCE,
  funds: { ...afterRead.funds, extra: sendEntries, milli: SENDS_MILLI },
  sent: sendsSoFar,
};

/** A page for one state, fresh each time it is picked. */
export function seed(state: State): Page {
  if (isSendAsState(state)) return seedSendAs(state, sentBase);
  if (playbookSeeds.is(state)) return playbookSeeds.seed(state, sentBase);
  if (isStripeState(state)) return seedStripe(state, startBase, sentBase);
  if (isLaterState(state))
    return seedLater(state, sentBase, () =>
      seedInbox('inbox-shared', seedSend('update-sent', sentBase)),
    );
  // The inbox's morning is the day after the update went (C-020, C-023).
  if (isInboxState(state)) return seedInbox(state, seedSend('update-sent', sentBase));
  switch (state) {
    case 'signed-out':
      return { ...blank };
    case 'empty':
      return { ...signedIn, screen: 'home' };
    case 'site-read':
      return { ...afterRead, screen: 'understood' };
    case 'site-unreadable':
      return {
        ...signedIn,
        screen: 'questions',
        url: site.unreadableUrl,
        unreadable: true,
        answers,
      };
    case 'first-email-sent':
      return {
        ...afterRead,
        screen: 'first-email',
        firstEmail: { status: 'sent', sentAt: '2026-11-14T14:02:00Z' },
      };
    case 'first-email-delivered':
      // A provider reported delivery: the only way this screen says "It arrived".
      return {
        ...afterRead,
        screen: 'first-email',
        firstEmail: { status: 'delivered', sentAt: '2026-11-14T14:02:00Z' },
      };
    case 'error':
      return { ...afterRead, screen: 'first-email', firstEmail: { status: 'failed' } };
    case 'offline':
      return { ...signedIn, screen: 'website', net: 'offline', url: site.url };
    case 'slow':
      return { ...signedIn, screen: 'website', net: 'slow', url: site.url, reading: true };
    case 'section-inbox':
    case 'section-reaches':
    case 'section-more':
    case 'section-balance':
    case 'section-business':
      return { ...sentBase, screen: SECTION_SCREEN[state] };
    case 'balance-low':
    case 'balance-zero':
    case 'balance-add':
    case 'balance-failed':
      return seedBalance(state, sentBase);
    case 'knows-list':
    case 'knows-empty':
    case 'knows-item':
    case 'knows-editing':
    case 'knows-erased':
    case 'knows-fact':
      return seedKnows(state, sentBase);
    case 'team-alone':
    case 'team-invite':
    case 'team-sent':
    case 'team-pending':
    case 'team-with-sam':
    case 'team-person':
    case 'team-removed':
      return seedTeam(state, sentBase);
    case 'update-entry':
    case 'update-draft':
    case 'update-card':
    case 'update-blocked':
    case 'update-toomany':
    case 'update-short':
    case 'update-scheduled':
    case 'update-undone':
    case 'update-sending':
    case 'update-down':
    case 'update-held':
    case 'update-sent':
    case 'update-results':
    case 'update-paused':
    case 'update-paused-by-reach':
    case 'update-who':
    case 'update-skipped':
    case 'results-paused':
    case 'results-bounced':
      return seedSend(state, sentBase, startBase);
    case 'flows-none':
    case 'flows-few':
    case 'flow-running':
    case 'flow-waiting':
    case 'flow-off':
    case 'flow-unconnected':
    case 'flow-people':
    case 'flow-step-send':
    case 'flow-step-wait':
    case 'flow-editing':
    case 'flow-new':
    case 'flow-sentence':
    case 'flow-cannot':
    case 'flow-template':
    case 'templates-list':
    case 'template-receipt':
    case 'template-held':
    case 'template-preview':
    case 'template-tested':
    case 'template-versions':
    case 'template-fallback':
    case 'template-new':
    case 'look':
    case 'look-layout':
    case 'look-signature':
    case 'look-saved':
    case 'look-undone':
    case 'look-no-address':
      return seedFlows(state, sentBase);
    case 'topics-start':
    case 'topics-added':
    case 'topics-adding':
    case 'topics-removed':
    case 'topic-open':
    case 'topic-none':
    case 'topic-asked':
    case 'limits':
    case 'card-fatigue':
    case 'card-spam':
    case 'person-topics':
    case 'person-stopped':
    case 'postal-ask':
    case 'postal-saved':
    case 'public-choosing':
    case 'public-saved':
    case 'public-gone':
    case 'public-expired':
    case 'public-confirmed':
      return seedTopics(state, sentBase);
    default:
      // Journey 1's states come before her address is connected, so before anything went to anyone.
      return seedPeople(state, BEFORE_ADDRESS.has(state) ? peopleIn : sentBase, startBase);
  }
}
