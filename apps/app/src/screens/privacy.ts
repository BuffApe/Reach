/**
 * Privacy (C-042, `/more/settings/privacy`): the approved views, wired to BuffCore's export requests
 * (the workspace's copy) and to `contacts`' forgets. Only the Owner asks for anything; anyone else
 * sees where things stand and who does them. A copy or a forget with a sign-in older than ten minutes
 * asks her to sign in again first.
 */
import { useMe, useShell } from '@buffcore/app-shell';
import { fillPath } from '@buffcore/contracts';
import { listRights } from '@buffcore/contracts/identity';
import { askExport, EXPORT_DOWNLOAD_PATH, listPrivacyRequests } from '@buffcore/contracts/privacy';
import { useT } from '@buffcore/i18n/react';
import { useAction, useRoute } from '@buffcore/sdk/react';
import {
  getSummary,
  privacyFind,
  privacyForget,
  privacyKeep,
  privacyList,
  privacyPerson,
} from 'contacts-extension/contract';
import { useState } from 'react';
import { countThreads } from '../../../../packages/conversations/src/contract.ts';
import { openLink } from './open-link.ts';
import type { PrivacyFindViewProps } from './PrivacyFindView.tsx';
import type { PrivacyPersonViewProps } from './PrivacyPersonView.tsx';
import type { PrivacyViewProps } from './PrivacyView.tsx';
import {
  askerOf,
  BACKUP_DAYS,
  copyOf,
  holdsOf,
  isSignInAgain,
  later,
  proofOf,
  rowsOf,
} from './privacy-data.ts';
import { loadOf } from './topics.ts';
import { useOwner, useWorkspace } from './use-workspace.ts';

const firstOf = (name: string) => name.split(' ')[0] ?? name;
const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

/** Who asks for copies and forgets, and whether the person looking is someone else: told whom to ask. */
function useWho() {
  const me = useMe();
  const { accountId, isOwner } = useWorkspace();
  const owner = useOwner();
  return {
    accountId,
    email: me.user.email,
    owner: isOwner ? firstOf(me.user.name) : (owner?.first ?? ''),
    ...(!isOwner && owner ? { ownerFace: { name: owner.name } } : {}),
    onlyLooking: !isOwner,
  };
}

/** Privacy's own page: the workspace's copy, finding who asked, and every request. */
export function usePrivacy(): Omit<PrivacyViewProps, 'onBack' | 'onFind'> {
  const { api, signOut } = useShell();
  const t = useT();
  const who = useWho();
  const { accountId } = who;
  const rights = useRoute(api, listRights, { params: { accountId } });
  const requests = useRoute(api, listPrivacyRequests, {
    params: { accountId },
    query: { limit: 50 },
  });
  const forgets = useRoute(api, privacyList, {});
  const people = useRoute(api, getSummary, {});
  const threads = useRoute(api, countThreads, {});
  const ask = useAction(api, askExport);
  const [signIn, setSignIn] = useState(false);
  const [proofId, setProofId] = useState<string | null>(null);

  const by = (userId: string) => askerOf(rights.data, userId, t('app.privacy.someone'));
  const exports = requests.data?.items ?? [];
  const mine = forgets.data?.items ?? [];
  const makeCopy = () => {
    if (ask.isPending) return;
    ask.mutate(
      { params: { accountId } },
      {
        onSuccess: () => {
          setSignIn(false);
          void requests.refetch();
        },
        onError: (error) => setSignIn(isSignInAgain(error)),
      },
    );
  };
  const ready = exports.find((r) => r.type === 'export' && r.status === 'ready');
  const download = (id: string) =>
    openLink(`${api.baseUrl}${fillPath(EXPORT_DOWNLOAD_PATH, { requestId: id })}`);

  return {
    everything: {
      people: people.data?.total ?? 0,
      conversations: threads.data?.total ?? 0,
      copy: copyOf(exports, signIn),
    },
    email: who.email,
    requests: rowsOf(exports, mine, by),
    proof: proofOf(
      mine.find((f) => f.id === proofId),
      by,
    ),
    owner: who.owner,
    onlyLooking: who.onlyLooking,
    timeZone: zone(),
    now: new Date().toISOString(),
    load: loadOf(
      requests.isPending || forgets.isPending || people.isPending || threads.isPending,
      requests.isError || forgets.isError || people.isError || threads.isError,
    ),
    onRetry: () => {
      void requests.refetch();
      void forgets.refetch();
      void people.refetch();
      void threads.refetch();
    },
    onCopy: makeCopy,
    onDownload: () => ready && download(ready.id),
    onSignIn: () => void signOut(),
    onOpen: (id) => {
      const row = mine.find((f) => f.id === id);
      if (row?.status === 'done') setProofId(id);
    },
    onCloseProof: () => setProofId(null),
  };
}

/** Finding the person who asked, by a name or an address: nothing is asked until something is typed. */
export function usePrivacyFind(): Omit<PrivacyFindViewProps, 'onBack' | 'onPick'> {
  const { api } = useShell();
  const [query, setQuery] = useState('');
  const typed = query.trim();
  const found = useRoute(api, privacyFind, { query: { q: typed } }, { enabled: typed !== '' });
  return {
    query,
    people:
      typed === ''
        ? []
        : (found.data?.items ?? []).map((one) => ({
            id: one.id,
            name: one.name,
            email: one.email ?? undefined,
            phone: one.phone ?? undefined,
          })),
    load: loadOf(typed !== '' && found.isPending, found.isError),
    onRetry: () => void found.refetch(),
    onQuery: setQuery,
  };
}

/** The person open: what Reach holds about them, forgetting them, and keeping them during the hold. */
export function usePrivacyPerson(id: string): Omit<PrivacyPersonViewProps, 'onBack'> {
  const { api, signOut } = useShell();
  const t = useT();
  const who = useWho();
  const read = useRoute(api, privacyPerson, { params: { id } });
  const forget = useAction(api, privacyForget);
  const keep = useAction(api, privacyKeep);
  const [asking, setAsking] = useState(false);
  const [signIn, setSignIn] = useState(false);
  const [failed, setFailed] = useState(false);

  const data = read.data;
  const hold = data?.forget?.status === 'waiting' || data?.forget?.status === 'failed';
  const now = new Date().toISOString();
  const days = data?.holdDays ?? 7;
  const close = () => {
    setAsking(false);
    setSignIn(false);
    setFailed(false);
  };
  const name = data?.person.name ?? '';
  return {
    person: {
      name,
      first: firstOf(name),
      email: data?.person.email ?? undefined,
      phone: data?.person.phone ?? undefined,
      kind: t(`app.kind.${data?.person.kind ?? 'new'}`),
      tags: data?.person.tags ?? [],
    },
    // What each package says it would erase, counted as the run will count it.
    holds: holdsOf(data?.holds),
    forget: {
      state: hold ? 'hold' : asking ? 'asking' : 'none',
      until: hold && data?.forget ? data.forget.holdUntil : later(now, days),
      copies: data?.copies ?? 0,
      failed,
      signIn,
    },
    holdDays: days,
    backupDays: BACKUP_DAYS,
    owner: who.owner,
    onlyLooking: who.onlyLooking,
    timeZone: zone(),
    now,
    load: loadOf(read.isPending, read.isError),
    onRetry: () => void read.refetch(),
    onSignIn: () => void signOut(),
    onForget: () => setAsking(true),
    onCancel: close,
    onConfirm: () => {
      if (forget.isPending) return;
      forget.mutate(
        { params: { id } },
        {
          onSuccess: () => {
            close();
            void read.refetch();
          },
          onError: (error) => {
            setSignIn(isSignInAgain(error));
            setFailed(!isSignInAgain(error));
          },
        },
      );
    },
    onKeep: () => {
      if (keep.isPending) return;
      keep.mutate({ params: { id } }, { onSuccess: () => void read.refetch() });
    },
  };
}
