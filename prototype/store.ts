/**
 * reach's prototype store: the page the screens read and the actions they call. The types are the
 * data model the build turns into tables, routes and actions (PROTOTYPE.md); nothing here talks to
 * the API or waits on a timer. A journey is a list of these actions applied at once.
 */
import { type AiPage, type AiPageAction, isAiPage, noAiPage, reduceAiPage } from './ai-page.ts';
import { type Alerts, type AlertsAction, noAlerts } from './alerts-store.ts';
import { type Funds, type FundsAction, noFunds } from './balance-store.ts';
import { NOW } from './data/ledger.ts';
import { site } from './data/maya.ts';
import { askOf, type SendRec } from './data/sends.ts';
import { addressDone, type Domain, type DomainAction, noDomain } from './domain-store.ts';
import { type Forward, type ForwardAction, noForward } from './forward-store.ts';
import { isInbox, reduceInboxPage } from './inbox-page.ts';
import { type Inbox, type InboxAction, noInbox } from './inbox-store.ts';
import { type Join, type JoinAction, noJoin } from './join-store.ts';
import { type Kinds, type KindsAction, noKinds } from './kinds-store.ts';
import { type Knows, type KnowsAction, noKnows } from './knows-store.ts';
import { type Lines, type LinesAction, noLines } from './lines-store.ts';
import { peopleNow } from './people-now.ts';
import {
  noPeople,
  type People,
  type PeopleAction,
  peopleScreen,
  reducePeople,
} from './people-store.ts';
import { noPrivacy, type Privacy, type PrivacyAction } from './privacy-store.ts';
import {
  isReaches,
  noReaches,
  type Reaches,
  type ReachesAction,
  reduceReaches,
} from './reaches-page.ts';
import type { Screen } from './screen-names.ts';
import { noSend, reduceSendPage, type Send, type SendAction } from './send-store.ts';
import { noSendAs, type SendAs, type SendAsAction } from './sendas-store.ts';
import { reduceSlice } from './slice-reduce.ts';
import { emptyGetStarted, isStart, reduceStart } from './start-store.ts';
import { noStripe, type StripeAction, type StripeLink } from './stripe-store.ts';
import { noTeam, type Team, type TeamAction } from './team-store.ts';
import { reduceTopicsPage } from './topics-page.ts';
import { noTopics, type Topics, type TopicsAction } from './topics-store.ts';
import { went } from './went.ts';
import { noWorkspaces, type Workspaces, type WorkspacesAction } from './workspaces-store.ts';

export type { Screen };
export { emptyGetStarted };

/** How the connection is: fine, gone, or slow (a button shows it is working). */
export type Net = 'ok' | 'offline' | 'slow';

/** The sign-in form: three choices, then an email, then the code we send. */
export interface GetStarted {
  step: 'choose' | 'email' | 'code';
  email: string;
  code: string;
  wrongCode: boolean;
  /** A new code was just sent. */
  resent: boolean;
}

/** What the AI understood about the business (`site_profile`). */
export interface Profile {
  businessName: string;
  line: string;
  tone: string;
  questions: readonly string[];
  source: 'website' | 'questions';
  edited: boolean;
}

/** The three short questions, for no website or one that can't be read. */
export interface Answers {
  /** What the business is called: asked first, and the name "what we understood" shows. */
  name: string;
  what: string;
  who: string;
  voice: string;
}

/** The welcome email to herself (`first_email`). */
export interface FirstEmail {
  /** `sent` left; `delivered` only when a provider says so (C-107). */
  status: 'draft' | 'sending' | 'sent' | 'delivered' | 'failed';
  sentAt?: string;
}

/** The email has gone: sent, or delivered. */
export const emailOut = (f: FirstEmail): boolean => f.status === 'sent' || f.status === 'delivered';

/** The page: the screen and everything the first five minutes keep. */
export interface Page {
  screen: Screen;
  signedIn: boolean;
  email: string;
  net: Net;
  getStarted: GetStarted;
  url: string;
  /** The site was tried and couldn't be read: say so, and ask the three questions. */
  unreadable: boolean;
  reading: boolean;
  profile: Profile | null;
  answers: Answers;
  firstEmail: FirstEmail;
  /** Cents left to spend. */
  balance: number;
  /** The last thing she did failed (the error state): the screen says so and offers a retry. */
  fault: boolean;
  people: People;
  domain: Domain;
  lines: Lines;
  /** The team inbox: its conversations, the view and thread open, what she writes (C-020). */
  inbox: Inbox;
  /** What Reach knows about the business, beyond what the site gave (C-030). */
  knows: Knows;
  /** Who is on her team, and who is invited (C-072). */
  team: Team;
  /** Own addresses, who may send as whom, and how shared ones sign (C-113). */
  sendAs: SendAs;
  /** What buzzes her phone (C-024). */
  alerts: Alerts;
  /** The AI's switch and its record (C-032). */
  ai: AiPage;
  /** Sam opening her invitation, on his phone (C-124). */
  join: Join;
  /** Which workspace his phone has open, and the other as he left it (C-126). */
  workspaces: Workspaces;
  /** Her real Stripe account: connected or not, and when it was last read (C-110). */
  stripe: StripeLink;
  /** What each person is to the business, as the team sorted them (C-115). */
  kinds: Kinds;
  /** Her Gmail or Outlook forwarding into Reach, and the line it keeps (C-099). */
  forward: Forward;
  /** Topics she added, her postal address, and the public unsubscribe page (C-059, C-063, C-064). */
  topics: Topics;
  /** The update she is telling her beta users, and whether sending is paused (C-013 to C-016). */
  send: Send;
  /** Her flows, templates and how her emails look (C-068, C-069, C-088). */
  reaches: Reaches;
  /** The draws since her first email, and adding money (C-012). */
  funds: Funds;
  privacy: Privacy; // Copies of her data, and forgetting someone who asks (C-042).
  /** She is reading her website again from More › Your business: it ends back there. */
  rereading: boolean;
  /** Every send that went, from the model: each has its line in the history (`went.ts`). */
  sent: readonly SendRec[];
  /** The moment the page is at: what happens next is dated from it. */
  now: string;
}

/** A page with nothing yet: signed out, at the first screen. */
export const blank: Page = {
  screen: 'get-started',
  signedIn: false,
  email: '',
  net: 'ok',
  getStarted: emptyGetStarted,
  url: '',
  unreadable: false,
  reading: false,
  profile: null,
  answers: { name: '', what: '', who: '', voice: '' },
  firstEmail: { status: 'draft' },
  balance: 0,
  fault: false,
  people: noPeople,
  domain: noDomain,
  lines: noLines,
  inbox: noInbox,
  knows: noKnows,
  team: noTeam,
  sendAs: noSendAs,
  alerts: noAlerts,
  ai: noAiPage,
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
  rereading: false,
  sent: [],
  now: NOW,
};

/** What a screen asks the store to do. */
export type Action =
  | { type: 'go'; screen: Screen }
  | { type: 'provider' }
  | { type: 'choose-email' }
  | { type: 'email'; email: string }
  | { type: 'send-code' }
  | { type: 'code'; code: string }
  | { type: 'confirm-code' }
  | { type: 'resend-code' }
  | { type: 'next' }
  | { type: 'url'; url: string }
  | { type: 'read-site' }
  | { type: 'no-website' }
  | { type: 'answer'; field: keyof Answers; value: string }
  | { type: 'finish-questions' }
  | { type: 'fix-line'; line: string }
  | { type: 'fix-profile'; field: 'businessName' | 'tone'; value: string }
  | { type: 'confirm-profile' }
  | { type: 'send-first-email' }
  | { type: 'retry' }
  | { type: 'reread' }
  | { type: 'signed-out' }
  /** Emails went that she didn't send from here (receipts, codes): a send from the model. */
  | { type: 'emails-went'; send: SendRec }
  | PeopleAction
  | DomainAction
  | LinesAction
  | InboxAction
  | KnowsAction
  | TeamAction
  | SendAsAction
  | AlertsAction
  | AiPageAction
  | JoinAction
  | WorkspacesAction
  | StripeAction
  | KindsAction
  | ForwardAction
  | TopicsAction
  | SendAction
  | ReachesAction
  | FundsAction
  | PrivacyAction;

const isTopics = (a: Action): a is TopicsAction => a.type.startsWith('topics-');
const isSend = (a: Action): a is SendAction => a.type.startsWith('send-');
const isPeople = (a: Action): a is PeopleAction => a.type.startsWith('people-');

/** The screens a re-read passes through. */
const REREAD: readonly Screen[] = ['website', 'understood', 'questions'];

/** The store's reducer: pure, so a journey's steps are the same actions at once. */
export function reduce(page: Page, action: Action): Page {
  if (isStart(action)) return reduceStart(page, action);
  const slice = reduceSlice(page, action);
  if (slice) return slice;
  if (isAiPage(action)) return reduceAiPage(page, action);
  if (isInbox(action)) return reduceInboxPage(page, action);
  if (isTopics(action)) return reduceTopicsPage(page, action);
  if (isSend(action)) return reduceSendPage(page, action);
  if (isReaches(action)) return reduceReaches(page, action);
  if (isPeople(action)) {
    const people = reducePeople(page.people, action);
    const next = {
      ...page,
      people,
      screen: peopleScreen(action, people) ?? page.screen,
      fault: false,
    };
    // The ask goes now, to the people who haven't answered and never to anyone who asked us to stop.
    if (action.type !== 'people-ask' || page.people.asked) return next;
    return went(next, askOf(peopleNow(page.people), page.now));
  }
  switch (action.type) {
    case 'go':
      // Leaving the website steps ends a re-read, wherever she goes.
      return {
        ...page,
        screen: action.screen,
        fault: false,
        rereading: page.rereading && REREAD.includes(action.screen),
      };
    case 'retry':
      return { ...page, fault: false };
    case 'reread':
      return { ...page, screen: 'website', rereading: true, url: page.url || site.url };
    case 'next':
      // Home's one next step, in the order she takes them.
      if (page.profile === null) return { ...page, screen: 'website' };
      if (!emailOut(page.firstEmail)) return { ...page, screen: 'first-email' };
      if (page.people.total === 0) return { ...page, screen: 'import' };
      // Skipped, it still sends only to her: her own address stays next (START-19). On a server
      // that sends from its own address, seeing that page is the step (C-144).
      if (!addressDone(page.domain)) return { ...page, screen: 'domain' };
      // Everything is set: the next step is telling her beta users something (C-013).
      return { ...page, screen: 'reaches' };
    case 'signed-out':
      return { ...blank };
    case 'emails-went':
      return went(page, action.send);
    default:
      // The slices' own actions were taken above.
      return page;
  }
}
