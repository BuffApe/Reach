import { useShell } from '@buffcore/app-shell';
import { inviteMember, listAccountInvites } from '@buffcore/contracts/identity';
import { useAction } from '@buffcore/sdk/react';
import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { copyText } from '../../../screens/share.ts';
import { TeamInviteView } from '../../../screens/TeamInviteView.tsx';
import type { TeamRole } from '../../../screens/TeamRoles.tsx';
import { TeamSentView } from '../../../screens/TeamSentView.tsx';
import { inviteExpiry } from '../../../screens/team-data.ts';
import { useWorkspace } from '../../../screens/use-workspace.ts';

const toTeam = () => router.replace('/more/team');

/**
 * Invite someone (C-072, C-124): their email and what they may do (Teammate or Watcher), then
 * "Invite sent". BuffCore emails the invitation (a fake outbox until email is connected) and, asked
 * for it, gives its link once, which the sent screen shows to copy while she is on it. If the email
 * could not be sent, the invitation waits on their page, where she can send it again.
 *
 * Only the Owner invites (C-125, C-126): a Teammate or a Watcher who lands here is sent to the team,
 * which shows them. The server refuses them as well.
 */
export default function Invite() {
  return useWorkspace().isOwner ? <InviteFor /> : <Redirect href="/more/team" />;
}

function InviteFor() {
  const { api } = useShell();
  const { accountId } = useWorkspace();
  const send = useAction(api, inviteMember, [listAccountInvites.path]);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<TeamRole>('teammate');
  const [sent, setSent] = useState<{ email: string; role: TeamRole; link?: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const onSend = () => {
    const to = email.trim();
    if (to === '' || send.isPending) return;
    send.mutate(
      {
        params: { accountId },
        body: { email: to, role, expiresAt: inviteExpiry(Date.now()), link: true },
      },
      {
        onSuccess: (invite) => {
          if (invite.emailSent) setSent({ email: invite.email, role, link: invite.link });
          else router.replace(`/more/team/${invite.id}`);
        },
      },
    );
  };

  if (sent) {
    return (
      <TeamSentView
        email={sent.email}
        joinsAs={sent.role}
        link={sent.link}
        copied={copied}
        onCopy={() => sent.link && void copyText(sent.link).then(setCopied)}
        onBack={toTeam}
        onDone={toTeam}
      />
    );
  }
  return (
    <TeamInviteView
      email={email}
      role={role}
      load={send.isError ? 'error' : 'ready'}
      onBack={() => (router.canGoBack() ? router.back() : toTeam())}
      onRetry={() => send.reset()}
      onEmail={setEmail}
      onRole={setRole}
      onSend={onSend}
    />
  );
}
