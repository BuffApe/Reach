/**
 * Privacy's sample data (C-042): BuffCore's privacy requests as `listRequests` answers them, the
 * days BuffCore keeps a copy, holds a deletion and keeps a backup, and what the AI remembers about
 * a person (the `knowledge` extension's memories). `ape prototype data` reads it. Made up, never real.
 */
import type { Mate } from './inbox.ts';

/** BuffCore's hold before a deletion runs (`privacy.holdDays`, its default): it can be cancelled until then. */
export const HOLD_DAYS = 7;
/** How long a ready copy can be downloaded (`retention.exports`). */
export const EXPORT_DAYS = 7;
/** BuffCore's `ape backup` removes backups over 30 days old: a forget can't reach one until then. */
export const BACKUP_DAYS = 30;

/** What a person's copy, or the workspace's, weighs once made: the ZIP's bytes. */
export const WORKSPACE_BYTES = 18_400_000;
export const PERSON_BYTES = 46_000;

/** What Reach holds about one person, part by part: each extension answers its own (C-042). */
export interface Holds {
  /** Their record: how many addresses it has (email and phone). */
  addresses: number;
  /** Their record's tags ("beta user"). */
  tags: number;
  /** Where they came from (a file and its row, Stripe, a form): 1 when it is known. */
  origin: number;
  /** Consent answers on their record: each channel and topic they answered. */
  consent: number;
  conversations: number;
  messages: number;
  /** Notes only the team sees, on their conversations. */
  notes: number;
  /** Emails that went to them. */
  sends: number;
  /** What the AI remembers about them (`knowledge_memory`). */
  memories: number;
  /** The AI's sorts and drafts on their conversations. */
  ai: number;
  /** The AI's suggestions about their record (the kind it thinks they are), each with its reason. */
  suggestions: number;
}

/**
 * One request, as BuffCore's `privacy_requests` keeps it: a copy (`export`) or a forget
 * (`deletion`), of the whole workspace or of one person (`contact`, the subject `contacts` adds).
 * Once a forget has run, the person's ID goes: the row says a person was forgotten, not who.
 */
export interface PrivacyRequest {
  id: string;
  type: 'export' | 'deletion';
  about: 'workspace' | 'contact';
  /** The person's ID while they are kept; null for the workspace, and once they are forgotten. */
  personId: string | null;
  status: 'waiting' | 'ready' | 'expired' | 'failed' | 'done' | 'cancelled';
  askedBy: Mate;
  askedAt: string;
  /** A forget runs then, unless someone keeps the person first. */
  holdUntil: string | null;
  /** A ready copy can be downloaded until then; an ended one, until the day it ended. */
  expiresAt: string | null;
  /** When it finished: a copy made, a forget run, a forget kept. */
  endedAt: string | null;
  /** A copy still ready that held someone a forget erased: that forget's ID, which ended it. */
  endedBy: string | null;
  /** A ready copy's size. */
  bytes: number | null;
  /** What a forget removed, part by part, with no name: its proof. */
  removed: Holds | null;
}

/** What the AI remembers about someone (`knowledge_memory`), by their ID: from their own emails. */
export interface Memory {
  id: string;
  personId: string;
  text: string;
  source: string;
}

/** Lena Haugen, who wrote about the designer role and later asks to be forgotten. */
export const LENA = '01928c6e-7000-7000-8000-000000000106';

export const memories: readonly Memory[] = [
  {
    id: '01928c6e-7000-7000-8000-000000000901',
    personId: LENA,
    text: 'Could start in January, three days a week.',
    source: 'conversation-lena-portfolio',
  },
  {
    id: '01928c6e-7000-7000-8000-000000000902',
    personId: LENA,
    text: 'Her portfolio is mostly onboarding work.',
    source: 'conversation-lena-portfolio',
  },
];
