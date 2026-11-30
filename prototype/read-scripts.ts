/**
 * Reading mail's named states (C-112), each played as real inbox actions from the morning: the
 * Small Teams Letter (pictures waiting, too long to show whole), Jamal's plain reply with its
 * history folded, Wen's files and the viewer, PayPal's mail that couldn't be confirmed, Spam and
 * Not spam, and a mail read offline or still loading. `inbox-scripts.ts` merges these.
 */
import { C } from './inbox-ids.ts';
import type { InboxScript } from './inbox-scripts.ts';
import type { InboxAction } from './inbox-store.ts';

export type ReadState =
  | 'inbox-letter'
  | 'inbox-letter-images'
  | 'inbox-letter-whole'
  | 'inbox-quoted'
  | 'inbox-quoted-open'
  | 'inbox-files'
  | 'inbox-viewer'
  | 'inbox-saved'
  | 'inbox-spam'
  | 'inbox-unconfirmed'
  | 'inbox-not-spam'
  | 'inbox-letter-offline'
  | 'inbox-thread-slow';

const view = (v: 'shared' | 'maya' | 'spam'): InboxAction => ({ type: 'inbox-view', view: v });
const open = (id: string): InboxAction => ({ type: 'inbox-open', id });

/** The letter's one email, and the address it comes from. */
const LETTER = 'n1';
const LETTER_FROM = 'letter@smallteams.example';

const letter = [view('shared'), open(C.letter)];
const jamal = [view('shared'), open(C.jamal)];
const wen = [view('maya'), open(C.wen)];

export const readScripts: Record<ReadState, InboxScript> = {
  'inbox-letter': { actions: letter },
  'inbox-letter-images': { actions: [...letter, { type: 'inbox-images', message: LETTER }] },
  'inbox-letter-whole': {
    actions: [
      ...letter,
      { type: 'inbox-trust', address: LETTER_FROM },
      { type: 'inbox-toast-gone' },
      { type: 'inbox-whole', message: LETTER },
    ],
  },
  'inbox-quoted': { actions: jamal },
  'inbox-quoted-open': { actions: [...jamal, { type: 'inbox-quoted', message: 'j3' }] },
  'inbox-files': { actions: wen },
  'inbox-viewer': { actions: [...wen, { type: 'inbox-file', message: 'w2', file: 'wf1' }] },
  'inbox-saved': { actions: [...wen, { type: 'inbox-file', message: 'w2', file: 'wf3' }] },
  'inbox-spam': { actions: [view('spam')] },
  'inbox-unconfirmed': { actions: [view('spam'), open(C.paypal)] },
  'inbox-not-spam': {
    actions: [view('spam'), open(C.leo), { type: 'inbox-not-spam', ids: [C.leo] }],
  },
  'inbox-letter-offline': { actions: letter, net: 'offline' },
  'inbox-thread-slow': { actions: letter, net: 'slow' },
};
