/**
 * Privacy's props (C-042), built from the store's page: the app's screens and the scenes both call
 * these, so a scene says what the app says. Who asked is the team's face; a forget that ran keeps
 * a count and never a name, and its proof says only what it can prove.
 */
import type { PrivacyFindViewProps } from '../apps/app/src/screens/PrivacyFindView.tsx';
import type { PrivacyPersonViewProps } from '../apps/app/src/screens/PrivacyPersonView.tsx';
import type { PrivacyViewProps } from '../apps/app/src/screens/PrivacyView.tsx';
import type { CopyState, Proof, RequestRow } from '../apps/app/src/screens/privacy-types.ts';
import { type Mate, mates } from './data/inbox.ts';
import { maya, workspace } from './data/maya.ts';
import { hueFor } from './data/people.ts';
import { BACKUP_DAYS, HOLD_DAYS, type PrivacyRequest } from './data/privacy.ts';
import { kindOfName } from './kind-props.ts';
import { peopleNow } from './people-now.ts';
import { countOf, holdsOf, personEver } from './privacy-holds.ts';
import { holdsThem } from './privacy-store.ts';
import type { Common, Dispatch } from './screen-common.ts';
import type { Page } from './store.ts';

/** Who asked, as the team's face. */
const askerOf = (m: Mate) => ({ name: mates[m].name, first: mates[m].first, hue: mates[m].hue });

/** Only the Owner asks for copies and forgets, and downloads one; anyone else is told who does. */
const whoOf = (page: Page) => ({
  owner: maya.firstName,
  ownerFace: { name: maya.name, hue: maya.hue },
  onlyLooking: page.sendAs.viewer !== 'owner',
});

const later = (at: string, n: number) =>
  new Date(new Date(at).getTime() + n * 86_400_000).toISOString();

/** The newest copy of the workspace, or of one person, and where it stands. */
export function copyOf(
  page: Page,
  about: 'workspace' | 'contact',
  personId: string | null,
): CopyState {
  if (page.privacy.signIn === about) return { status: 'sign-in' };
  const r = page.privacy.requests.find(
    (x) => x.type === 'export' && x.about === about && x.personId === personId,
  );
  if (!r) return { status: 'none' };
  if (r.status === 'ready' && r.expiresAt) {
    return {
      status: 'ready',
      madeAt: r.endedAt ?? r.askedAt,
      expiresAt: r.expiresAt,
      bytes: r.bytes ?? 0,
    };
  }
  if (r.status === 'expired' && r.expiresAt) {
    return { status: 'expired', endedAt: r.expiresAt, forgot: Boolean(r.endedBy) };
  }
  return { status: r.status === 'failed' ? 'failed' : 'waiting' };
}

/** One request as the list says it: a forget that ran keeps a count, never a name. */
function rowOf(page: Page, r: PrivacyRequest): RequestRow {
  const name = personEver(page, r.personId)?.name;
  const forget = r.type === 'deletion';
  return {
    id: r.id,
    what: r.about === 'workspace' ? 'workspace' : forget ? 'forget' : 'copy',
    name,
    status: r.status,
    by: askerOf(r.askedBy),
    at: r.status === 'done' && r.endedAt ? r.endedAt : r.askedAt,
    holdUntil: r.holdUntil ?? undefined,
    removed: r.removed ? countOf(r.removed) : undefined,
    opens: Boolean(name) || (forget && r.status === 'done'),
  };
}

/**
 * The forget whose proof is open: who on the team asked and when, when it ran, what went, the copies
 * it ended, and the day the last backup that holds them is gone.
 */
function proofOf(page: Page): Proof | undefined {
  const r = page.privacy.requests.find((x) => x.id === page.privacy.proof);
  if (!r?.removed) return undefined;
  const done = r.endedAt ?? r.askedAt;
  return {
    by: askerOf(r.askedBy),
    asked: r.askedAt,
    done,
    holds: r.removed,
    copies: page.privacy.requests.filter((x) => x.endedBy === r.id).length,
    backupsGone: later(done, BACKUP_DAYS),
  };
}

/** Privacy's own page: the workspace's copy, finding who asked, and every request. */
export function privacyProps(page: Page, c: Common, dispatch: Dispatch): PrivacyViewProps {
  const open = (id: string) => {
    const r = page.privacy.requests.find((x) => x.id === id);
    if (r?.type === 'deletion' && r.status === 'done') dispatch({ type: 'privacy-proof', id });
    else if (r?.personId) dispatch({ type: 'privacy-pick', id: r.personId });
  };
  return {
    everything: {
      people: page.people.total,
      conversations: page.inbox.convs.length,
      copy: copyOf(page, 'workspace', null),
    },
    email: page.email || maya.email,
    requests: page.privacy.requests.map((r) => rowOf(page, r)),
    proof: proofOf(page),
    ...whoOf(page),
    timeZone: workspace.timeZone,
    now: page.now,
    load: c.load,
    offline: c.offline,
    onBack: c.go('more'),
    onRetry: c.onRetry,
    onCopy: () => dispatch({ type: 'privacy-copy', about: 'workspace' }),
    onDownload: () => dispatch({ type: 'privacy-download', id: 'workspace' }),
    onSignIn: () => dispatch({ type: 'privacy-sign-in' }),
    onFind: c.go('privacy-find'),
    onOpen: open,
    onCloseProof: () => dispatch({ type: 'privacy-proof', id: null }),
  };
}

/** Up to this many people found at once: a name or an address narrows it. */
const FOUND = 20;

/** Finding who asked, by name or address, in her list as it is now. */
export function findProps(page: Page, c: Common, dispatch: Dispatch): PrivacyFindViewProps {
  const q = page.privacy.query.trim().toLowerCase();
  const found = q
    ? peopleNow(page.people)
        .filter((p) => [p.name, p.email, p.phone ?? ''].some((x) => x.toLowerCase().includes(q)))
        .slice(0, FOUND)
    : [];
  return {
    query: page.privacy.query,
    people: found.map((p) => ({
      id: p.id,
      name: p.name,
      email: p.email,
      phone: p.phone,
      hue: hueFor(p.name),
    })),
    load: c.load,
    offline: c.offline,
    onBack: c.go('privacy'),
    onRetry: c.onRetry,
    onQuery: (query) => dispatch({ type: 'privacy-query', query }),
    onPick: (id) => dispatch({ type: 'privacy-pick', id }),
  };
}

/** The person open: what Reach holds about them, and forgetting them (no copy of one person yet). */
export function personProps(
  page: Page,
  c: Common,
  dispatch: Dispatch,
): PrivacyPersonViewProps | undefined {
  const pr = page.privacy;
  const p = personEver(page, pr.personId);
  if (!p) return undefined;
  const hold = pr.requests.find(
    (r) => r.type === 'deletion' && r.personId === p.id && r.status === 'waiting',
  );
  return {
    person: {
      name: p.name,
      first: p.name.split(' ')[0] ?? p.name,
      email: p.email,
      phone: p.phone,
      hue: hueFor(p.name),
      kind: kindOfName(c, p.name),
      tags: p.tags,
    },
    holds: holdsOf(page, p),
    forget: {
      state: hold ? 'hold' : pr.asking ? 'asking' : 'none',
      until: hold?.holdUntil ?? later(page.now, HOLD_DAYS),
      copies: pr.requests.filter((r) => holdsThem(r, p.id)).length,
      failed: pr.failed,
      signIn: pr.stale,
    },
    holdDays: HOLD_DAYS,
    backupDays: BACKUP_DAYS,
    ...whoOf(page),
    timeZone: workspace.timeZone,
    now: page.now,
    load: c.load,
    offline: c.offline,
    onBack: c.go('privacy'),
    onRetry: c.onRetry,
    onSignIn: () => dispatch({ type: 'privacy-sign-in' }),
    onForget: () => dispatch({ type: 'privacy-forget' }),
    onConfirm: () => dispatch({ type: 'privacy-confirm' }),
    onCancel: () => dispatch({ type: 'privacy-cancel' }),
    onKeep: () => dispatch({ type: 'privacy-keep' }),
  };
}
