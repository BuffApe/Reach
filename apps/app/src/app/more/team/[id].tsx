import { useMe, useShell } from '@buffcore/app-shell';
import {
  changeInvite,
  listAccountInvites,
  listRights,
  resendInvite,
  revokeInvite,
  setRights,
} from '@buffcore/contracts/identity';
import { useT } from '@buffcore/i18n/react';
import { useAction, useRoute } from '@buffcore/sdk/react';
import { listDomains, listLines } from 'channels-extension/contract';
import { ownName } from 'channels-extension/own-name';
import { giveAddress } from 'channels-extension/send-as-contract';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { listMemberEmails } from '../../../../../api/src/modules/team/contract.ts';
import { copyText } from '../../../screens/share.ts';
import { TeamPersonView } from '../../../screens/TeamPersonView.tsx';
import type { TeamRole } from '../../../screens/TeamRoles.tsx';
import { emailsOf, invitesOf, membersOf } from '../../../screens/team-data.ts';
import { useWorkspace } from '../../../screens/use-workspace.ts';

const toTeam = () => router.replace('/more/team');

/**
 * One person on her team, or one invitation waiting (C-072, C-124). A member's role is changed in
 * place. An invitation is changed in place too (`change_invite`) and sent again as itself
 * (`resend_invite`): the earlier email's code stops working and the new one's works, and the link
 * of the one just sent is shown once, to copy, while she is on this screen. Removing a member goes
 * back to the list, which makes the removal after its few seconds for Undo.
 *
 * Only the Owner opens anyone (C-125, C-126): a Teammate or a Watcher who lands here is sent to the
 * team, which shows them. The server refuses them as well.
 */
export default function Person() {
  return useWorkspace().isOwner ? <PersonFor /> : <Redirect href="/more/team" />;
}

function PersonFor() {
  const { api } = useShell();
  const t = useT();
  const me = useMe();
  const { accountId, isOwner } = useWorkspace();
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const params = { accountId };
  const rights = useRoute(api, listRights, { params });
  const invites = useRoute(
    api,
    listAccountInvites,
    { params, query: { limit: 100 } },
    { enabled: isOwner },
  );
  const emails = useRoute(api, listMemberEmails, {}, { enabled: isOwner });
  const setRole = useAction(api, setRights, [listRights.path]);
  const change = useAction(api, changeInvite, [listAccountInvites.path]);
  const resend = useAction(api, resendInvite, [listAccountInvites.path]);
  const revoke = useAction(api, revokeInvite, [listAccountInvites.path]);
  // A teammate's own address (C-113): the Owner gives it, on the team's domain once that is ready.
  const lines = useRoute(api, listLines, { query: { limit: 100 } }, { enabled: isOwner });
  const domains = useRoute(api, listDomains, { query: { limit: 100 } }, { enabled: isOwner });
  const give = useAction(api, giveAddress, [listLines.path]);
  const [failed, setFailed] = useState(false);
  /** The link of the invitation she just sent again: shown once, gone when she leaves. */
  const [link, setLink] = useState<string | undefined>();
  const [resent, setResent] = useState(false);
  const [copied, setCopied] = useState(false);

  const member = membersOf(rights.data, me.user, t('app.team.someone'), emailsOf(emails.data)).find(
    (m) => m.id === id,
  );
  const waiting = invitesOf(invites.data).find((i) => i.id === id);
  const found = member ?? waiting;
  const loading = rights.isPending || (isOwner && invites.isPending);
  const reading = rights.isFetching || invites.isFetching;
  const error =
    rights.isError ||
    invites.isError ||
    setRole.isError ||
    change.isError ||
    resend.isError ||
    give.isError ||
    failed;

  const theirs = (lines.data?.items ?? []).find((l) => l.personal && l.ownerId === id);
  // An address can be given only on a domain that is ready: until then there is none to offer.
  const domain = (domains.data?.items ?? []).find((d) => d.status === 'ready');
  const own =
    isOwner && member?.role === 'teammate' && !member.you && (theirs || domain)
      ? {
          address: theirs?.address ?? `${ownName(member.name, '')}@${domain?.name ?? ''}`,
          first: member.name.split(' ')[0] ?? member.name,
          on: Boolean(theirs),
          // Taking an address back is not built yet: on, it stays on.
          onChange: (on: boolean) => {
            if (on && !theirs && !give.isPending) give.mutate({ params: { userId: id }, body: {} });
          },
        }
      : undefined;

  // Someone who is no longer here (removed, or the invitation was canceled) has no page. Not while
  // the lists are being read again.
  useEffect(() => {
    if (!loading && !reading && !error && !found) toTeam();
  }, [loading, reading, error, found]);

  const onRole = (role: TeamRole) => {
    if (role === found?.role) return;
    if (waiting) {
      if (!change.isPending)
        change.mutate({ params: { accountId, inviteId: waiting.id }, body: { role } });
      return;
    }
    const person = rights.data?.people.find((p) => p.userId === id);
    if (!person || setRole.isPending) return;
    setRole.mutate({ params: { accountId, userId: id }, body: { role, rights: person.rights } });
  };

  const onResend = () => {
    if (!waiting || resend.isPending) return;
    resend.mutate(
      { params: { accountId, inviteId: waiting.id }, body: { link: true } },
      {
        onSuccess: (sent) => {
          setLink(sent.link);
          setResent(true);
          setCopied(false);
        },
      },
    );
  };

  return (
    <TeamPersonView
      name={found ? (member?.name ?? waiting?.email ?? '') : ''}
      email={member?.email ?? ''}
      role={found?.role ?? 'teammate'}
      pending={Boolean(waiting)}
      resent={resent}
      link={link}
      copied={copied}
      own={own}
      load={error ? 'error' : loading || !found ? 'loading' : 'ready'}
      onBack={() => (router.canGoBack() ? router.back() : toTeam())}
      onRetry={() => {
        if (setRole.isError) setRole.reset();
        if (change.isError) change.reset();
        if (resend.isError) resend.reset();
        if (give.isError) give.reset();
        if (failed) setFailed(false);
        void rights.refetch();
        if (isOwner) void invites.refetch();
      }}
      onCopy={() => link && void copyText(link).then(setCopied)}
      onRole={onRole}
      onResend={onResend}
      onCancel={() => {
        if (!waiting || revoke.isPending) return;
        revoke
          .mutateAsync({ params: { accountId, inviteId: waiting.id } })
          .then(toTeam)
          .catch(() => setFailed(true));
      }}
      onRemove={() =>
        router.navigate({
          pathname: '/more/team',
          params: { removing: id, name: member?.name ?? '' },
        })
      }
    />
  );
}
