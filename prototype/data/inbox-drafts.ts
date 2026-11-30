/**
 * Drafts (C-111, `conversations_draft`): what she started and didn't send yet, saved as she types,
 * so one started on her phone can be finished on her computer. The morning's two: a reply to
 * Marcus she began last night on her phone, and an introduction she began on her computer on
 * Wednesday. Made up, never real.
 */
import type { AddressId, Mate } from './inbox.ts';
import type { MailFile } from './inbox-mail.ts';

/** Where a draft was started. */
export type Started = 'phone' | 'tablet' | 'computer';

/** A file going with a draft: still going up until the upload ends. */
export interface DraftFile extends MailFile {
  uploading?: boolean;
}

export interface Draft {
  id: string;
  /** Who is writing it: a draft is only its author's. */
  by: Mate;
  /** The conversation it answers; none for a new email or a forward. */
  conv?: string;
  /** A forward: the conversation it sends on, with the files of its latest email kept. */
  forward?: string;
  from: AddressId;
  /** People by name, or addresses she typed. */
  to: readonly string[];
  cc: readonly string[];
  /** Never shown to the others. */
  bcc: readonly string[];
  subject: string;
  body: string;
  files: readonly DraftFile[];
  /** When it comes back if nobody answers (C-116); null for no reminder. */
  remindAt: string | null;
  /** When it goes, once she picked Send later; null to send now. */
  sendAt: string | null;
  started: Started;
  /** When it last changed. */
  at: string;
}

export const morningDrafts: readonly Draft[] = [
  {
    id: 'draft-1',
    by: 'maya',
    conv: 'conversation-marcus-quote',
    from: 'hello',
    to: ['Marcus Bell'],
    cc: [],
    bcc: [],
    subject: 'Re: Quick quote for a piece on note apps',
    body: 'Hi Marcus, happy to. Would Tuesday at 10 work for a short call?',
    files: [],
    remindAt: null,
    sendAt: null,
    started: 'phone',
    at: '2026-11-20T02:40:00Z',
  },
  {
    id: 'draft-2',
    by: 'maya',
    from: 'maya',
    to: ['Omar Haddad', 'Ravi Menon'],
    cc: [],
    bcc: [],
    subject: 'Omar, meet Ravi',
    body: 'Omar, meet Ravi. He built a lovely export tool on ours, and I think your pilot could use it.',
    files: [],
    remindAt: null,
    sendAt: null,
    started: 'computer',
    at: '2026-11-18T22:10:00Z',
  },
];

/** Someone she met at an event, whose address she types: not in People yet (journey 10). */
export const investorAddress = 'jordan@fieldstone.example';
