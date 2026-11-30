import { useMe, useShell } from '@buffcore/app-shell';
import { listAccountInvites, listRights, removeMember } from '@buffcore/contracts/identity';
import { useT } from '@buffcore/i18n/react';
import { useAction, useRoute } from '@buffcore/sdk/react';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { listMemberEmails } from '../../../../../api/src/modules/team/contract.ts';
import { TeamView } from '../../../screens/TeamView.tsx';
import { emailsOf, invitesOf, membersOf } from '../../../screens/team-data.ts';
import { useOwner, useWorkspace } from '../../../screens/use-workspace.ts';

interface Removal {
  id: string;
  name: string;
}

/**
 * More › Team (C-072): BuffCore's members, roles and invitations for her workspace. Alone, it is one
 * line and an invite button. A removal waits the toast's few seconds so Undo can take it back; it is
 * made when the toast goes, or when she leaves the screen. Only the Owner reads the invitations
 * (BuffCore's right to invite), so the others see the members.
 */
export default function Team() {
  const { api } = useShell();
  const t = useT();
  const me = useMe();
  // The workspace open (C-126), and whether he is its Owner: only the Owner invites and changes roles.
  const { accountId, isOwner } = useWorkspace();
  const owner = useOwner();
  const params = { accountId };
  const rights = useRoute(api, listRights, { params });
  const invites = useRoute(
    api,
    listAccountInvites,
    { params, query: { limit: 100 } },
    { enabled: isOwner },
  );
  // The others' addresses: BuffCore's list leaves them out, so `team` gives them to the Owner.
  const emails = useRoute(api, listMemberEmails, {}, { enabled: isOwner });
  const remove = useAction(api, removeMember, [listRights.path]);

  const { removing, name } = useLocalSearchParams<{ removing?: string; name?: string }>();
  const pending = useRef<Removal | null>(null);
  const [removed, setRemoved] = useState<Removal | null>(null);
  /** Removed for good, until the list is read again without them. */
  const [gone, setGone] = useState<string[]>([]);
  const mutate = useRef(remove.mutate);
  mutate.current = remove.mutate;

  const commit = () => {
    const p = pending.current;
    pending.current = null;
    setRemoved(null);
    if (!p) return;
    setGone((ids) => [...ids, p.id]);
    mutate.current({ params: { accountId, userId: p.id } });
  };
  const commitRef = useRef(commit);
  commitRef.current = commit;

  // She removed someone on their page: it said so there, and here it waits for Undo.
  useEffect(() => {
    if (!removing) return;
    commitRef.current();
    pending.current = { id: removing, name: name ?? '' };
    setRemoved(pending.current);
    router.setParams({ removing: undefined, name: undefined });
  }, [removing, name]);
  // Leaving the screen makes the removal she asked for.
  useEffect(() => () => commitRef.current(), []);

  const members = membersOf(
    rights.data,
    me.user,
    t('app.team.someone'),
    emailsOf(emails.data),
  ).filter((m) => m.id !== removed?.id && !gone.includes(m.id));
  const failed = rights.isError || (isOwner && invites.isError) || remove.isError;
  const onRetry = () => {
    if (remove.isError) {
      remove.reset();
      setGone([]);
    } else {
      void rights.refetch();
      if (isOwner) void invites.refetch();
    }
  };

  return (
    <TeamView
      members={members}
      invites={invitesOf(invites.data)}
      removed={removed ?? undefined}
      load={
        rights.isPending || (isOwner && invites.isPending) ? 'loading' : failed ? 'error' : 'ready'
      }
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/more'))}
      onRetry={onRetry}
      {...(isOwner
        ? {
            onInvite: () => router.push('/more/team/invite'),
            onOpen: (id: string) => router.push(`/more/team/${id}`),
          }
        : owner
          ? { owner }
          : {})}
      onUndo={() => {
        pending.current = null;
        setRemoved(null);
      }}
      onDismiss={() => commit()}
    />
  );
}
