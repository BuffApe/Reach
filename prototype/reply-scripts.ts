/**
 * A reply's named states beyond its words (C-111, C-113, J10 steps 3 and 6), played as real inbox
 * actions from the morning: Maya copies Sam and attaches the new deck on her reply to Priya; picks
 * whom to copy; and, on Sam's phone with her yes, Sam answers Marcus on maya@ as her.
 * `inbox-scripts.ts` merges these with the rest.
 */
import { C } from './inbox-ids.ts';
import type { InboxScript } from './inbox-scripts.ts';
import type { InboxAction } from './inbox-store.ts';

export type ReplyState =
  | 'inbox-reply-files'
  | 'inbox-reply-copies'
  | 'inbox-reply-sent-files'
  | 'inbox-reply-as';

/** Marcus's yearly plan, on maya@: Sam answered it as Maya yesterday (C-113). */
export const MARCUS_YEARLY = 'conversation-marcus-yearly';

const forPriya: InboxAction[] = [
  { type: 'inbox-view', view: 'for-me' },
  { type: 'inbox-open', id: C.priya },
  {
    type: 'inbox-draft',
    text: 'Hi Priya, yes: 2.1% is monthly, on paying teams only. The new deck has the cohort table.',
  },
];

/** Sam in Cc and the new deck, its upload done (J10 step 3). */
export const withDeck: InboxAction[] = [
  { type: 'inbox-cc-field', field: 'cc' },
  { type: 'inbox-cc-add', who: 'Sam Okafor' },
  { type: 'inbox-reply-attach', file: 'file-deck' },
  { type: 'inbox-reply-uploaded' },
];

export const replyScripts: Record<ReplyState, InboxScript> = {
  'inbox-reply-files': { actions: [...forPriya, ...withDeck] },
  'inbox-reply-copies': {
    actions: [
      ...forPriya,
      { type: 'inbox-sheet', sheet: 'copies' },
      { type: 'inbox-cc-field', field: 'cc' },
      { type: 'inbox-cc-type', text: 'sa' },
    ],
  },
  'inbox-reply-sent-files': { actions: [...forPriya, ...withDeck, { type: 'inbox-send' }] },
  // Sam's phone, with Maya's yes until 6 PM: he answers Marcus from maya@, as her.
  'inbox-reply-as': {
    actions: [
      { type: 'inbox-as', as: 'sam' },
      { type: 'inbox-open', id: MARCUS_YEARLY },
      {
        type: 'inbox-draft',
        text: 'Hi Marcus, the yearly plan is on your account now: five seats, from December 1.',
      },
      { type: 'inbox-send' },
      { type: 'inbox-toast-gone' },
    ],
    yes: true,
  },
};
