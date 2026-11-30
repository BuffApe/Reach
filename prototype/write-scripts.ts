/**
 * The new email's named states (C-111, C-113, C-116), each played as real inbox actions from the
 * morning: Maya writes to Jordan, an investor she met at demo day, whom People doesn't have yet;
 * replies to all, forwards Wen's contract, and a reminder comes due on Monday. `inbox-scripts.ts`
 * merges these with the rest, so the panel, the scenes and the tests play the same thing.
 */

import { INBOX_NOW } from './data/inbox.ts';
import { investorAddress } from './data/inbox-drafts.ts';
import { type Grant, SAM_ID } from './data/send-as.ts';
import { snoozeTimes } from './inbox-format.ts';
import { C } from './inbox-ids.ts';
import type { InboxScript } from './inbox-scripts.ts';
import type { InboxAction } from './inbox-store.ts';
import { remindTimes } from './write-model.ts';

export type WriteState =
  | 'inbox-write-empty'
  | 'inbox-write-suggest'
  | 'inbox-write-typing'
  | 'inbox-write-copies'
  | 'inbox-write-from'
  | 'inbox-write-as'
  | 'inbox-write-uploading'
  | 'inbox-write-too-big'
  | 'inbox-write-stop'
  | 'inbox-write-later'
  | 'inbox-write-scheduled'
  | 'inbox-write-sent'
  | 'inbox-write-failed'
  | 'inbox-write-offline'
  | 'inbox-write-remind'
  | 'inbox-write-reminded'
  | 'inbox-reply-all'
  | 'inbox-reply-remind'
  | 'inbox-forward'
  | 'inbox-forwarded'
  | 'inbox-drafts'
  | 'inbox-sent-view'
  | 'inbox-reminder-due';

/** Maya's yes for Sam today, from 8 AM until 6 PM her time, in C-113's own shape. */
export const yesToday: Grant = {
  id: 'grant-2',
  line: 'maya',
  member: SAM_ID,
  by: 'maya',
  from: '2026-11-20T13:00:00Z',
  until: '2026-11-20T23:00:00Z',
  ended: null,
  how: null,
};

/** Monday at 8 AM her time: a later send, and the reminder in three days. */
export const MONDAY = snoozeTimes(INBOX_NOW)[2] as string;
export const IN_3_DAYS = remindTimes(INBOX_NOW)[1]?.at as string;
/** Monday, 9:30 AM her time: the reminder has come due, and Jordan hasn't answered. */
export const MONDAY_LATER = '2026-11-23T14:30:00Z';

const NEW: InboxAction = { type: 'inbox-new' };
const SEND: InboxAction = { type: 'inbox-write-send' };

/** She types in the To line, then picks whom she meant. */
export const writeTo = (who: string): InboxAction[] => [
  { type: 'inbox-write-type', text: who },
  { type: 'inbox-write-add', who },
];

/** Her email to Jordan, an investor she met on Tuesday: no one in People has the address. */
export const investor: InboxAction[] = [
  NEW,
  ...writeTo(investorAddress),
  { type: 'inbox-write-subject', text: 'Good to meet you at demo day' },
  {
    type: 'inbox-write-body',
    text: 'Hi Jordan,\n\nIt was good to meet you at demo day on Tuesday. As promised: 140 teams pay for Lumen Notes now, and churn is 2.1% a month.\n\nCould we find 30 minutes next week?',
  },
];

const view = (v: 'drafts' | 'sent' | 'maya' | 'for-me'): InboxAction => ({
  type: 'inbox-view',
  view: v,
});
const open = (id: string): InboxAction => ({ type: 'inbox-open', id });

/** Wen's contract forwarded to the team's lawyer, its files kept. */
export const forwardWen: InboxAction[] = [
  view('maya'),
  open(C.wen),
  { type: 'inbox-forward', id: C.wen },
  ...writeTo('counsel@harborlegal.example'),
  {
    type: 'inbox-write-body',
    text: 'Could you read this before I sign? Wen would like it back by Friday.',
  },
];

const omarReply: InboxAction[] = [
  view('for-me'),
  open(C.omar),
  { type: 'inbox-reply-all' },
  {
    type: 'inbox-draft',
    text: 'Hi Omar and Nadia, a pilot for both teams sounds right. I will send the plan on Monday.',
  },
];

export const writeScripts: Record<WriteState, InboxScript> = {
  'inbox-write-empty': { actions: [NEW] },
  'inbox-write-suggest': { actions: [NEW, { type: 'inbox-write-type', text: 'ra' }] },
  'inbox-write-typing': { actions: investor },
  'inbox-write-copies': {
    actions: [
      ...investor,
      { type: 'inbox-write-field', field: 'cc' },
      ...writeTo('Ravi Menon'),
      { type: 'inbox-write-field', field: 'bcc' },
    ],
  },
  'inbox-write-from': { actions: [...investor, { type: 'inbox-write-sheet', sheet: 'from' }] },
  // Sam writes as Maya while her yes holds, until 6 PM today (C-113).
  'inbox-write-as': {
    yes: true,
    actions: [
      { type: 'inbox-as', as: 'sam' },
      NEW,
      { type: 'inbox-write-from', from: 'maya' },
      ...writeTo('Marcus Bell'),
      { type: 'inbox-write-subject', text: 'Your yearly plan' },
      {
        type: 'inbox-write-body',
        text: 'Hi Marcus, Maya is flying today, so I am writing for her: your yearly plan starts on December 1.',
      },
    ],
  },
  'inbox-write-uploading': {
    actions: [...investor, { type: 'inbox-write-attach', file: 'file-deck' }],
  },
  'inbox-write-too-big': {
    actions: [
      ...investor,
      { type: 'inbox-write-attach', file: 'file-metrics' },
      { type: 'inbox-write-attach', file: 'file-demo' },
    ],
  },
  // Hana asked us to stop emailing her: Send asks first, and she decides.
  'inbox-write-stop': {
    actions: [
      NEW,
      ...writeTo('Hana Okafor'),
      { type: 'inbox-write-subject', text: 'Your export' },
      { type: 'inbox-write-body', text: 'Hi Hana, the CSV export you asked about is out now.' },
      SEND,
    ],
  },
  'inbox-write-later': { actions: [...investor, { type: 'inbox-write-sheet', sheet: 'later' }] },
  'inbox-write-scheduled': {
    actions: [view('drafts'), ...investor, { type: 'inbox-write-later', at: MONDAY }, SEND],
  },
  'inbox-write-sent': { actions: [...investor, SEND] },
  // She tapped Send and the provider said no: nothing went, and the email stays open.
  'inbox-write-failed': { actions: [...investor, { type: 'inbox-write-failed' }] },
  'inbox-write-offline': { actions: investor, net: 'offline' },
  'inbox-write-remind': { actions: [...investor, { type: 'inbox-write-sheet', sheet: 'remind' }] },
  'inbox-write-reminded': {
    actions: [...investor, { type: 'inbox-write-remind', at: IN_3_DAYS }],
  },
  'inbox-reply-all': { actions: omarReply },
  'inbox-reply-remind': { actions: [...omarReply, { type: 'inbox-remind', at: IN_3_DAYS }] },
  'inbox-forward': { actions: forwardWen },
  'inbox-forwarded': { actions: [...forwardWen, SEND, { type: 'inbox-toast-gone' }] },
  'inbox-drafts': { actions: [view('drafts')] },
  'inbox-sent-view': { actions: [view('sent')] },
  // Monday: Jordan hasn't answered, so the email is back in For me.
  'inbox-reminder-due': {
    actions: [
      ...investor,
      { type: 'inbox-write-remind', at: IN_3_DAYS },
      SEND,
      { type: 'inbox-toast-gone' },
      { type: 'inbox-clock', now: MONDAY_LATER },
      view('for-me'),
    ],
  },
};
