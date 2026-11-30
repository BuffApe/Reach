/**
 * Privacy (C-042), as the screens take it: BuffCore's export requests and `contacts`' forgets, read as
 * the copy and the rows the views want. Pure, so the sums are tested without a screen.
 */
import type { RouteOutput } from '@buffcore/contracts';
import type { listRights } from '@buffcore/contracts/identity';
import type { PrivacyRequest } from '@buffcore/contracts/privacy';
import type { privacyList } from 'contacts-extension/contract';
import type { Asker, CopyState, Holds, Proof, RequestRow } from './privacy-types.ts';

export type Forget = RouteOutput<typeof privacyList>['items'][number];
type Rights = RouteOutput<typeof listRights>;

/** BuffCore's `ape backup` removes a backup over 30 days old: until then a forget can't reach one. */
export const BACKUP_DAYS = 30;

const DAY_MS = 86_400_000;

/** A day some days on from another, as a moment. */
export const later = (at: string, days: number) =>
  new Date(new Date(at).getTime() + days * DAY_MS).toISOString();

/** The error BuffCore answers when a sign-in is too old to ask for a copy or a forget. */
export const isSignInAgain = (error: unknown) =>
  (error as { messageKey?: string } | null)?.messageKey === 'identity.errors.signInAgain';

/** Who on the team asked, as a face: their name from the team's list, else "Someone". */
export function askerOf(rights: Rights | undefined, userId: string, someone: string): Asker {
  const name = rights?.people.find((p) => p.userId === userId)?.name ?? someone;
  return { name, first: name.split(' ')[0] ?? name };
}

/**
 * The workspace's copy: the newest of BuffCore's export requests (they come newest first). A copy
 * that ended before its days were over ended because someone in it was forgotten. BuffCore doesn't say
 * how big a ready copy is, so none is claimed.
 */
export function copyOf(requests: readonly PrivacyRequest[], signIn: boolean): CopyState {
  if (signIn) return { status: 'sign-in' };
  const r = requests.find((x) => x.type === 'export');
  switch (r?.status) {
    case 'waiting':
      return { status: 'waiting' };
    case 'failed':
      return { status: 'failed' };
    case 'ready':
      return { status: 'ready', madeAt: r.askedAt, expiresAt: r.expiresAt ?? r.askedAt };
    case 'expired': {
      const forgot = Boolean(r.expiresAt && r.endedAt && r.endedAt < r.expiresAt);
      return {
        status: 'expired',
        endedAt: (forgot ? r.endedAt : (r.expiresAt ?? r.endedAt)) ?? r.askedAt,
        forgot,
      };
    }
    default:
      return { status: 'none' };
  }
}

/** What a forget removed, part by part, with no name: a part nobody reported is 0. */
export function holdsOf(removed: Readonly<Record<string, number>> | null | undefined): Holds {
  const n = (part: string) => removed?.[part] ?? 0;
  return {
    addresses: n('addresses'),
    tags: n('tags'),
    origin: Math.min(n('origin'), 1),
    consent: n('consent'),
    conversations: n('conversations'),
    messages: n('messages'),
    notes: n('notes'),
    sends: n('sends'),
    memories: n('memories'),
    ai: n('ai'),
    suggestions: n('suggestions'),
  };
}

/** How many things a forget removed: their record, and each part counted. */
export const countOf = (h: Holds): number =>
  1 +
  h.addresses +
  h.tags +
  h.origin +
  h.consent +
  h.conversations +
  h.messages +
  h.notes +
  h.sends +
  h.memories +
  h.ai +
  h.suggestions;

/**
 * Every request, newest first: the workspace's copies (BuffCore's) and each forget. A forget that ran
 * keeps a count and never a name; one still in its hold, or kept, opens the person. One whose run
 * failed is tried again, which the screen says as it waits for the day.
 */
export function rowsOf(
  requests: readonly PrivacyRequest[],
  forgets: readonly Forget[],
  who: (userId: string) => Asker,
): RequestRow[] {
  const copies = requests
    .filter((r) => r.type === 'export')
    .map(
      (r): RequestRow => ({
        id: r.id,
        what: 'workspace',
        status: r.status,
        by: who(r.askedBy),
        at: r.askedAt,
      }),
    );
  const forgotten = forgets.map((f): RequestRow => {
    const done = f.status === 'done';
    return {
      id: f.id,
      what: 'forget',
      name: f.person?.name,
      status: f.status === 'failed' ? 'waiting' : f.status,
      by: who(f.askedBy),
      at: done && f.endedAt ? f.endedAt : f.askedAt,
      holdUntil: f.holdUntil,
      removed: done && f.removed ? countOf(holdsOf(f.removed)) : undefined,
      opens: Boolean(f.person) || done,
    };
  });
  return [...copies, ...forgotten].sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));
}

/** A forget that ran: who asked and when, when it ran, what went, the copies it ended, the day the backups roll over. */
export function proofOf(f: Forget | undefined, who: (userId: string) => Asker): Proof | undefined {
  if (f?.status !== 'done' || !f.removed) return undefined;
  const done = f.endedAt ?? f.askedAt;
  return {
    by: who(f.askedBy),
    asked: f.askedAt,
    done,
    holds: holdsOf(f.removed),
    copies: f.copies,
    backupsGone: later(done, BACKUP_DAYS),
  };
}
