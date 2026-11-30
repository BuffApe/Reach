/**
 * The privacy slice of the prototype's store (C-042): BuffCore's requests for her workspace (a copy
 * of the workspace, a person's copy, forgetting a person), the person open, and what the screen is
 * asking. A forget takes the person out of her list at once (updates and flows skip them; a reply in
 * their own conversation still reaches them) and erases them when its hold is over, ending any copy
 * still ready that holds them. A copy and a forget both need a recent sign-in; only the Owner asks
 * for any of it, a rule of Reach's own. Pure like the rest.
 */
import {
  EXPORT_DAYS,
  HOLD_DAYS,
  PERSON_BYTES,
  type PrivacyRequest,
  WORKSPACE_BYTES,
} from './data/privacy.ts';
import { withCounts } from './people-now.ts';
import { eraseFrom, holdsOf, personEver } from './privacy-holds.ts';
import type { Page } from './store.ts';

export interface Privacy {
  /** BuffCore's requests for this workspace, newest first. */
  requests: readonly PrivacyRequest[];
  /** Who she is looking for, by name or address. */
  query: string;
  /** The person open on the privacy screen. */
  personId: string | null;
  /** "Forget Lena?" is open over her screen. */
  asking: boolean;
  /** The last forget didn't go through: nothing changed. */
  failed: boolean;
  /** Her sign-in is too old for a copy or a forget (BuffCore asks for one in the last 10 minutes). */
  stale: boolean;
  /** A copy waits for her to sign in again: the workspace's or the person's open. */
  signIn: 'workspace' | 'contact' | null;
  /** The forget whose proof is open. */
  proof: string | null;
  /** What forgets erased that the sample data still lists (memories, the AI's suggestions), by ID. */
  erased: readonly string[];
}

export const noPrivacy: Privacy = {
  requests: [],
  query: '',
  personId: null,
  asking: false,
  failed: false,
  stale: false,
  signIn: null,
  proof: null,
  erased: [],
};

export type PrivacyAction =
  | { type: 'privacy-copy'; about: 'workspace' | 'contact' }
  /** She signed in again: the copy or the forget that waited on it goes ahead. */
  | { type: 'privacy-sign-in' }
  /** The worker made the copy, or couldn't: what the prototype plays in place of waiting. */
  | { type: 'privacy-made'; ok: boolean }
  /** A week has gone: a ready copy can't be downloaded any more. */
  | { type: 'privacy-expire' }
  | { type: 'privacy-download'; id: string }
  | { type: 'privacy-query'; query: string }
  | { type: 'privacy-pick'; id: string }
  | { type: 'privacy-forget' }
  | { type: 'privacy-cancel' }
  | { type: 'privacy-confirm' }
  /** Keep the person open after all: their forget stops during its hold. */
  | { type: 'privacy-keep' }
  /** The hold is over: every forget waiting runs. */
  | { type: 'privacy-run' }
  | { type: 'privacy-proof'; id: string | null };

export const isPrivacy = (a: { type: string }): a is PrivacyAction => a.type.startsWith('privacy-');

/** What anyone may do here: look, search and open. Asking for a copy or a forget is the Owner's. */
const LOOKING = new Set(['privacy-query', 'privacy-pick', 'privacy-proof', 'privacy-cancel']);

const days = (at: string, n: number) =>
  new Date(new Date(at).getTime() + n * 86_400_000).toISOString();

/** The nth request a workspace makes, by its ID: the same every time it is played. */
export const requestId = (n: number) =>
  `01928c6e-7000-7000-8000-${String(960 + n).padStart(12, '0')}`;

/** A new request, asked by her now. */
function ask(page: Page, r: Pick<PrivacyRequest, 'type' | 'about' | 'personId'>): PrivacyRequest {
  return {
    id: requestId(page.privacy.requests.length + 1),
    ...r,
    status: 'waiting',
    askedBy: page.sendAs.viewer === 'owner' ? 'maya' : 'sam',
    askedAt: page.now,
    holdUntil: r.type === 'deletion' ? days(page.now, HOLD_DAYS) : null,
    expiresAt: null,
    endedAt: null,
    endedBy: null,
    bytes: null,
    removed: null,
  };
}

const withRequests = (page: Page, requests: readonly PrivacyRequest[], more = {}): Page => ({
  ...page,
  privacy: { ...page.privacy, requests, ...more },
  fault: false,
});

const update = (page: Page, id: string, fn: (r: PrivacyRequest) => PrivacyRequest) =>
  page.privacy.requests.map((r) => (r.id === id ? fn(r) : r));

/** Her list with this person out of it (forgotten, or in a forget's hold), or back in it. */
function listWithout(page: Page, id: string, out: boolean): Page['people'] {
  const gone = page.people.gone.filter((x) => x !== id);
  return withCounts({ ...page.people, gone: out ? [...gone, id] : gone });
}

/** A copy still ready that holds this person: any of the workspace, and their own. */
export const holdsThem = (r: PrivacyRequest, personId: string) =>
  r.type === 'export' &&
  r.status === 'ready' &&
  (r.about === 'workspace' || r.personId === personId);

/** Ask for a copy: of the workspace, or of the person open. One being made answers the ask. */
function copy(page: Page, about: 'workspace' | 'contact'): Page {
  const pr = page.privacy;
  if (pr.stale) return withRequests(page, pr.requests, { signIn: about });
  const personId = about === 'contact' ? pr.personId : null;
  const making = pr.requests.find(
    (r) =>
      r.type === 'export' && r.about === about && r.personId === personId && r.status === 'waiting',
  );
  if (making) return page;
  return withRequests(page, [ask(page, { type: 'export', about, personId }), ...pr.requests], {
    signIn: null,
  });
}

/** The newest copy being made is ready (with its size and its last day), or failed. */
function made(page: Page, ok: boolean): Page {
  const r = page.privacy.requests.find((x) => x.type === 'export' && x.status === 'waiting');
  if (!r) return page;
  const bytes = r.about === 'workspace' ? WORKSPACE_BYTES : PERSON_BYTES;
  return withRequests(
    page,
    update(page, r.id, (x) =>
      ok
        ? {
            ...x,
            status: 'ready',
            bytes,
            endedAt: page.now,
            expiresAt: days(page.now, EXPORT_DAYS),
          }
        : { ...x, status: 'failed', endedAt: page.now },
    ),
  );
}

/**
 * Forget the person open: out of her list at once, erased when the hold is over. Offline it doesn't
 * go through; with an old sign-in it waits for a new one (the sheet says so).
 */
function confirm(page: Page): Page {
  const pr = page.privacy;
  if (!pr.personId || pr.stale) return page;
  if (page.net === 'offline') return withRequests(page, pr.requests, { failed: true });
  const r = ask(page, { type: 'deletion', about: 'contact', personId: pr.personId });
  return {
    ...withRequests(page, [r, ...pr.requests], { asking: false, failed: false }),
    people: listWithout(page, pr.personId, true),
  };
}

/** She signed in again: the forget she was asking goes ahead, else the copy that waited. */
function signIn(page: Page): Page {
  const pr = { ...page.privacy, stale: false };
  const fresh = { ...page, privacy: pr };
  if (pr.asking) return confirm(fresh);
  return pr.signIn ? copy(fresh, pr.signIn) : withRequests(fresh, pr.requests);
}

/**
 * The hold is over: what Reach held about them goes, with its count kept and their name not, and
 * every copy still ready that holds them ends with it.
 */
function run(page: Page, id: string): Page {
  const r = page.privacy.requests.find((x) => x.id === id);
  const p = personEver(page, r?.personId ?? null);
  if (r?.status !== 'waiting' || !p) return page;
  const removed = holdsOf(page, p);
  const ran = r.holdUntil ?? page.now;
  // No request keeps their ID once they are forgotten: their copies go nameless too.
  const requests = page.privacy.requests.map((x): PrivacyRequest => {
    const after = x.personId === p.id ? { ...x, personId: null } : x;
    if (x.id === id) return { ...after, status: 'done', endedAt: ran, removed };
    if (holdsThem(x, p.id)) return { ...after, status: 'expired', expiresAt: ran, endedBy: id };
    return after;
  });
  const erased = eraseFrom(page, p, id);
  return {
    ...erased,
    privacy: {
      ...erased.privacy,
      requests,
      query: '',
      personId: page.privacy.personId === p.id ? null : page.privacy.personId,
    },
    screen: page.screen === 'privacy-person' ? 'privacy' : page.screen,
  };
}

export function reducePrivacy(page: Page, a: PrivacyAction): Page {
  if (page.sendAs.viewer !== 'owner' && !LOOKING.has(a.type)) return page;
  const pr = page.privacy;
  switch (a.type) {
    case 'privacy-copy':
      return copy(page, a.about);
    case 'privacy-sign-in':
      return signIn(page);
    case 'privacy-made':
      return made(page, a.ok);
    case 'privacy-expire':
      return withRequests(
        page,
        pr.requests.map((r) => (r.status === 'ready' ? { ...r, status: 'expired' } : r)),
      );
    case 'privacy-download':
      // An audited read of the file: nothing on the page changes.
      return page;
    case 'privacy-query':
      return withRequests(page, pr.requests, { query: a.query });
    case 'privacy-pick':
      return {
        ...withRequests(page, pr.requests, { personId: a.id, asking: false, failed: false }),
        screen: 'privacy-person',
      };
    case 'privacy-forget':
      return withRequests(page, pr.requests, { asking: true, failed: false });
    case 'privacy-cancel':
      return withRequests(page, pr.requests, { asking: false, failed: false });
    case 'privacy-confirm':
      return confirm(page);
    case 'privacy-keep': {
      const r = pr.requests.find(
        (x) => x.type === 'deletion' && x.personId === pr.personId && x.status === 'waiting',
      );
      if (!r?.personId) return page;
      return {
        ...withRequests(
          page,
          update(page, r.id, (x) => ({ ...x, status: 'cancelled', endedAt: page.now })),
        ),
        people: listWithout(page, r.personId, false),
      };
    }
    case 'privacy-run':
      return pr.requests
        .filter((r) => r.type === 'deletion' && r.status === 'waiting')
        .reduce((next, r) => run(next, r.id), page);
    case 'privacy-proof':
      return withRequests(page, pr.requests, { proof: a.id });
  }
}
