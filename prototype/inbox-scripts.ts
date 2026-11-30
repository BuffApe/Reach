/**
 * The team inbox's named states (C-020, C-021, C-114, C-116, C-023), each played as real inbox
 * actions from the morning after the CSV export update went. What Sam does meanwhile is his own
 * phone's, so a state plays it as his. The panel's states (`seeds-inbox.ts`) and the scenes
 * (`scenes-inbox.ts`) both play these, so they show the same thing.
 */
import { type AiState, aiMorning, aiScripts } from './ai-scripts.ts';
import { INBOX_NOW } from './data/inbox.ts';
import type { ConvAct } from './inbox-acts.ts';
import { C } from './inbox-ids.ts';
import { landInbox } from './inbox-lands.ts';
import { mayAsFor } from './inbox-page.ts';
import {
  type Inbox,
  type InboxAction,
  morning,
  noInbox,
  reduceInbox,
  type Signer,
} from './inbox-store.ts';
import { type ReadState, readScripts } from './read-scripts.ts';
import { type ReplyState, replyScripts } from './reply-scripts.ts';
import { noSendAs } from './sendas-store.ts';
import type { Screen } from './store.ts';
import { type MayAs, never } from './write-model.ts';
import { type WriteState, writeScripts, yesToday } from './write-scripts.ts';

export type InboxState =
  | AiState
  | WriteState
  | ReadState
  | ReplyState
  | 'inbox-nothing'
  | 'inbox-views'
  | 'inbox-for-me'
  | 'inbox-shared'
  | 'inbox-select'
  | 'inbox-thread'
  | 'inbox-mention'
  | 'inbox-sent'
  | 'inbox-replying'
  | 'inbox-second-reply'
  | 'inbox-long'
  | 'inbox-opted-out'
  | 'inbox-reminder'
  | 'inbox-race'
  | 'inbox-denied'
  | 'inbox-watcher'
  | 'inbox-snooze-choices'
  | 'inbox-snoozed'
  | 'inbox-search'
  | 'inbox-empty-view'
  | 'inbox-offline'
  | 'inbox-slow';

/**
 * A state's actions from the morning (or from nothing yet), and how the network is; `yes` when
 * Maya's yes for Sam to send as her is in force, until 6 PM today (C-113).
 */
export interface InboxScript {
  actions: InboxAction[];
  empty?: boolean;
  net?: 'offline' | 'slow';
  yes?: boolean;
  /** From the AI's morning, sorted and drafted (C-022). */
  ai?: boolean;
}

/** Where a state starts: nothing yet, the morning, or the AI's morning. */
export const baseOf = (s: InboxScript): Inbox => (s.empty ? noInbox : s.ai ? aiMorning : morning);

export { C } from './inbox-ids.ts';

const open = (id: string): InboxAction => ({ type: 'inbox-open', id });
const on = (id: string, act: ConvAct): InboxAction => ({ type: 'inbox-thread', id, act });
const view = (v: 'for-me' | 'shared' | 'spam' | 'maya'): InboxAction => ({
  type: 'inbox-view',
  view: v,
});
const forMe = view('for-me');
const shared = view('shared');

export const scripts: Record<InboxState, InboxScript> = {
  ...aiScripts,
  ...writeScripts,
  ...readScripts,
  ...replyScripts,
  'inbox-nothing': { actions: [], empty: true },
  'inbox-views': { actions: [] },
  'inbox-for-me': { actions: [forMe] },
  'inbox-shared': { actions: [shared] },
  'inbox-select': {
    actions: [forMe, { type: 'inbox-select', ids: [C.priya, C.wen] }],
  },
  'inbox-thread': { actions: [forMe, open(C.priya)] },
  // A note to Sam: "@" offers the team to mention.
  'inbox-mention': {
    actions: [
      forMe,
      open(C.priya),
      { type: 'inbox-mode', mode: 'note' },
      { type: 'inbox-draft', text: 'Thanks! Can you answer the writers question too, @' },
    ],
  },
  'inbox-sent': {
    actions: [
      forMe,
      open(C.priya),
      {
        type: 'inbox-draft',
        text: 'Hi Priya, yes: 2.1% is monthly, on paying teams only. Slide 6 has the cohort table.',
      },
      { type: 'inbox-send' },
    ],
  },
  'inbox-replying': { actions: [shared, open(C.dana)] },
  // Sam's reply to Dana lands a minute ago, and Maya, who wrote hers meanwhile, taps Send.
  'inbox-second-reply': {
    actions: [
      shared,
      open(C.dana),
      on(C.dana, { kind: 'mate-sends' }),
      { type: 'inbox-draft', text: 'Hi Dana, a Friday reminder is a lovely idea. We will add it.' },
      { type: 'inbox-send' },
    ],
  },
  'inbox-long': { actions: [shared, open(C.tomas)] },
  'inbox-opted-out': { actions: [shared, open(C.hana)] },
  'inbox-reminder': { actions: [forMe, open(C.lena)] },
  // Both start on Tomas's question; Sam's tap landed first, so it is his.
  'inbox-race': {
    actions: [
      shared,
      open(C.tomas),
      on(C.tomas, { kind: 'mate-holds', mate: 'sam' }),
      on(C.tomas, { kind: 'hold' }),
    ],
  },
  // Sam, a teammate, opens Wen's contract, which Maya holds, and tries to take it.
  'inbox-denied': {
    actions: [
      { type: 'inbox-as', as: 'sam' },
      view('maya'),
      open(C.wen),
      on(C.wen, { kind: 'take' }),
    ],
  },
  'inbox-watcher': { actions: [{ type: 'inbox-as', as: 'watcher' }, shared, open(C.omar)] },
  'inbox-snooze-choices': {
    actions: [forMe, open(C.omar), { type: 'inbox-sheet', sheet: 'snooze' }],
  },
  'inbox-snoozed': {
    actions: [
      forMe,
      open(C.omar),
      { type: 'inbox-sheet', sheet: 'snooze' },
      { type: 'inbox-snooze', until: '2026-11-26T13:00:00.000Z' },
    ],
  },
  'inbox-search': {
    actions: [
      { type: 'inbox-search' },
      { type: 'inbox-query', text: 'the investor I met at demo day' },
      { type: 'inbox-find' },
    ],
  },
  // A new workspace: nothing has come in yet, so Spam is empty too.
  'inbox-empty-view': { actions: [view('spam')], empty: true },
  'inbox-offline': { actions: [forMe, open(C.priya)], net: 'offline' },
  'inbox-slow': { actions: [shared], net: 'slow' },
};

/** A state's yes for Sam to send as Maya (C-113), on the inbox's clock: today's, or none. */
export const mayAsOfScript = (s: InboxScript): MayAs =>
  s.yes ? mayAsFor({ ...noSendAs, grants: [yesToday] }, INBOX_NOW) : never;

/** A state's inbox and the screen it lands on, played through the slice's own reducer. */
export function playInbox(s: InboxScript, sign: Signer): { inbox: Inbox; screen: Screen } {
  let inbox = baseOf(s);
  let screen: Screen = 'inbox';
  const mayAs = mayAsOfScript(s);
  for (const a of s.actions) {
    ({ inbox, screen } = landInbox(a, inbox, reduceInbox(inbox, a, sign, mayAs), screen));
  }
  return { inbox, screen };
}
