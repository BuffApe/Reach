/** Team, invite, invite sent and one person: the store's page mapped onto the views (C-072). */
import { TeamInviteView } from '../apps/app/src/screens/TeamInviteView.tsx';
import { TeamPersonView } from '../apps/app/src/screens/TeamPersonView.tsx';
import { TeamSentView } from '../apps/app/src/screens/TeamSentView.tsx';
import { TeamView } from '../apps/app/src/screens/TeamView.tsx';
import { inviteLink } from './data/team.ts';
import type { Common, Dispatch } from './screen-common.ts';
import { viewerOf } from './sendas-owner.ts';
import { personOf } from './sendas-props.ts';
import { inviteOffer, ownAddressOf, sentAddress, unreadLocal } from './sendas-team.ts';
import type { Page } from './store.ts';

type Props = { page: Page; dispatch: Dispatch; c: Common };

export function TeamScreen({ page, dispatch, c }: Props) {
  const { team } = page;
  const me = viewerOf(page);
  // A Teammate (Sam, on Maya's) sees who is on it; only the Owner invites or changes a role (C-125).
  const owner = me?.role === 'owner' ? undefined : team.members.find((m) => m.role === 'owner');
  return (
    <TeamView
      members={team.members.map((m) => ({
        ...m,
        you: m.id === me?.id,
        hue: personOf(m).hue,
      }))}
      owner={owner ? personOf(owner) : undefined}
      invites={team.invites}
      removed={
        team.removed ? { id: team.removed.member.id, name: team.removed.member.name } : undefined
      }
      load={c.load}
      offline={c.offline}
      onBack={c.go('more')}
      onRetry={c.onRetry}
      onInvite={owner ? undefined : () => dispatch({ type: 'team-invite' })}
      onOpen={owner ? undefined : (id) => dispatch({ type: 'team-open', id })}
      onUndo={() => dispatch({ type: 'team-undo' })}
      onDismiss={() => dispatch({ type: 'team-dismiss' })}
    />
  );
}

export function TeamInviteScreen({ page, dispatch, c }: Props) {
  return (
    <TeamInviteView
      email={page.team.email}
      role={page.team.role}
      link={inviteLink}
      copied={page.team.copied}
      load={c.load}
      offline={c.offline}
      onBack={c.go('team')}
      onRetry={c.onRetry}
      onEmail={(email) => dispatch({ type: 'team-email', email })}
      onRole={(role) => dispatch({ type: 'team-role', role })}
      onSend={() => dispatch({ type: 'team-send' })}
      onCopy={() => dispatch({ type: 'team-copy' })}
      own={inviteOffer(page, dispatch)}
      unread={unreadLocal(page)}
    />
  );
}

export function TeamSentScreen({ page, dispatch, c }: Props) {
  const invite = page.team.invites.find((i) => i.id === page.team.sent);
  if (!invite) return null;
  return (
    <TeamSentView
      email={invite.email}
      joinsAs={invite.role}
      ownAddress={sentAddress(page, invite)}
      link={inviteLink}
      copied={page.team.copied}
      load={c.load}
      offline={c.offline}
      onBack={c.go('team')}
      onRetry={c.onRetry}
      onCopy={() => dispatch({ type: 'team-copy' })}
      onDone={c.go('team')}
    />
  );
}

export function TeamPersonScreen({ page, dispatch, c }: Props) {
  const { team } = page;
  const member = team.members.find((m) => m.id === team.selected);
  const invite = team.invites.find((i) => i.id === team.selected);
  const who = member ?? invite;
  if (!who) return null;
  const id = who.id;
  return (
    <TeamPersonView
      name={member ? member.name : (invite?.email ?? '')}
      hue={member ? personOf(member).hue : undefined}
      email={who.email}
      role={who.role}
      pending={invite !== undefined}
      resent={(invite?.sent ?? 1) > 1}
      own={ownAddressOf(page, who, invite !== undefined, dispatch)}
      load={c.load}
      offline={c.offline}
      onBack={c.go('team')}
      onRetry={c.onRetry}
      onRole={(role) => dispatch({ type: 'team-set-role', id, role })}
      onResend={() => dispatch({ type: 'team-resend', id })}
      onCancel={() => dispatch({ type: 'team-cancel', id })}
      onRemove={() => dispatch({ type: 'team-remove', id })}
    />
  );
}
