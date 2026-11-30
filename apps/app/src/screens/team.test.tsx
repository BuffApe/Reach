import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { commonFor } from '../../../../prototype/scenes-inbox-kit.ts';
import { seed } from '../../../../prototype/seeds.ts';
import { type Action, reduce } from '../../../../prototype/store.ts';
import { TeamScreen } from '../../../../prototype/team-screens.tsx';
import { canSend, justYou } from '../../../../prototype/team-store.ts';
import en from '../i18n/en.ts';
import es from '../i18n/es.json' with { type: 'json' };
import { MoreView } from './MoreView.tsx';
import {
  ShellTeamInviteView,
  ShellTeamPersonView,
  ShellTeamSentView,
  ShellTeamView,
} from './shell-team-views.tsx';
import { SizeProvider } from './size.tsx';
import { TeamInviteView, type TeamInviteViewProps } from './TeamInviteView.tsx';
import { TeamPersonView, type TeamPersonViewProps } from './TeamPersonView.tsx';
import { TeamSentView } from './TeamSentView.tsx';
import { TeamView, type TeamViewProps } from './TeamView.tsx';

function show(ui: ReactNode, locale: 'en' | 'es' = 'en') {
  const translator = createI18n({ catalogs: [{ en, es }], locale });
  return render(
    <I18nProvider translator={translator}>
      <SizeProvider size="phone">{ui}</SizeProvider>
    </I18nProvider>,
  );
}

const noop = () => {};
const tap = (words: string) => fireEvent.click(screen.getByText(words));

const maya = {
  id: 'maya',
  name: 'Maya Torres',
  email: 'maya@example.com',
  role: 'owner',
  you: true,
} as const;
const sam = {
  id: 'member-2',
  name: 'Sam Okafor',
  email: 'sam@lumennotes.example',
  role: 'teammate',
} as const;

const team: TeamViewProps = {
  members: [maya, sam],
  invites: [],
  onBack: noop,
  onInvite: noop,
  onOpen: noop,
};

const invite: TeamInviteViewProps = {
  email: '',
  role: 'teammate',
  link: 'https://reach.example/join/x',
  onBack: noop,
  onEmail: noop,
  onRole: noop,
  onSend: noop,
  onCopy: noop,
};

const person: TeamPersonViewProps = {
  name: 'Sam Okafor',
  email: sam.email,
  role: 'teammate',
  onBack: noop,
  onRole: noop,
  onResend: noop,
  onCancel: noop,
  onRemove: noop,
};

describe('TeamView', () => {
  it('is her own row, one line and a button when she is alone', () => {
    show(<TeamView {...team} members={[maya]} />);
    expect(screen.getByText('Maya Torres (you)')).toBeTruthy();
    expect(screen.getByText('Owner · maya@example.com')).toBeTruthy();
    expect(screen.getByText('Just you, for now')).toBeTruthy();
    expect(screen.getByText('Invite someone')).toBeTruthy();
    expect(screen.queryByText('Teammate')).toBeNull();
  });

  it('lists people with their role, opens one, and not herself', () => {
    const onOpen = vi.fn();
    show(<TeamView {...team} onOpen={onOpen} />);
    expect(screen.getByText('Maya Torres (you)')).toBeTruthy();
    // Each row is a face, the name and one line: the role and the address, never a chip (PEOPLE-07).
    expect(screen.getByText('Teammate · sam@lumennotes.example')).toBeTruthy();
    tap('Sam Okafor');
    expect(onOpen).toHaveBeenCalledWith('member-2');
    tap('Maya Torres (you)');
    expect(onOpen).toHaveBeenCalledOnce();
  });

  it('shows an invite waiting, and opens it', () => {
    const onOpen = vi.fn();
    show(
      <TeamView
        {...team}
        invites={[{ id: 'invite-2', email: 'ali@x.example', role: 'watcher' }]}
        onOpen={onOpen}
      />,
    );
    // In the same card, said once: the address, then the role and that it waits.
    expect(screen.queryByText('Waiting to join')).toBeNull();
    expect(screen.getByText('Invited as Watcher · not joined yet')).toBeTruthy();
    tap('ali@x.example');
    expect(onOpen).toHaveBeenCalledWith('invite-2');
  });

  it('removes with Undo and no question', () => {
    const onUndo = vi.fn();
    const onInvite = vi.fn();
    show(
      <TeamView
        {...team}
        onInvite={onInvite}
        removed={{ id: 'member-2', name: 'Sam Okafor' }}
        onUndo={onUndo}
      />,
    );
    expect(screen.getByText('Sam Okafor is off your team.')).toBeTruthy();
    expect(screen.queryByText(/are you sure/i)).toBeNull();
    tap('Undo');
    tap('Invite someone');
    expect(onUndo).toHaveBeenCalledOnce();
    expect(onInvite).toHaveBeenCalledOnce();
  });

  it('shows a Teammate the team, himself as you, with no Invite and no row to open (C-125)', () => {
    show(
      <TeamView
        {...team}
        members={[
          { ...maya, you: false },
          { ...sam, you: true },
        ]}
        onInvite={undefined}
        onOpen={undefined}
        owner={{ name: 'Maya Torres', first: 'Maya' }}
      />,
    );
    expect(screen.queryByText('Invite someone')).toBeNull();
    expect(screen.getByText('Sam Okafor (you)')).toBeTruthy();
    expect(screen.getByText('Maya Torres')).toBeTruthy();
    expect(
      screen.getByText('Maya, the Owner, invites people and changes their roles.'),
    ).toBeTruthy();
    expect(screen.queryAllByRole('button').map((b) => b.textContent)).not.toContain('Sam Okafor');
  });

  it('as a Teammate on the prototype, marks him and hides what only Maya may do', () => {
    const team = reduce(seed('workspace-more'), { type: 'go', screen: 'team' });
    show(<TeamScreen page={team} dispatch={noop} c={commonFor()} />);
    expect(screen.getByText('Sam Okafor (you)')).toBeTruthy();
    expect(screen.queryByText('Maya Torres (you)')).toBeNull();
    expect(screen.queryByText('Invite someone')).toBeNull();
  });

  it('says it in Spanish', () => {
    show(<TeamView {...team} members={[maya]} />, 'es');
    expect(screen.getByText('Solo tú, por ahora')).toBeTruthy();
  });
});

describe('TeamInviteView', () => {
  it('invites by email with a role, or copies a link', () => {
    const onRole = vi.fn();
    const onCopy = vi.fn();
    const onSend = vi.fn();
    show(
      <TeamInviteView
        {...invite}
        email="a@b.example"
        onRole={onRole}
        onCopy={onCopy}
        onSend={onSend}
      />,
    );
    tap('Watcher');
    expect(onRole).toHaveBeenCalledWith('watcher');
    fireEvent.click(screen.getByLabelText('Copy the link'));
    expect(onCopy).toHaveBeenCalledOnce();
    tap('Send invite');
    expect(onSend).toHaveBeenCalledOnce();
    // Each role in one line (PEOPLE-08), the chosen one an ink radio.
    expect(screen.getByText('Reads and adds notes. Never sends or spends.')).toBeTruthy();
    // A Teammate's role says whether they can send updates and spend the balance.
    expect(screen.getByText(/runs updates from your balance. Can’t add money/)).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'Teammate' }).getAttribute('aria-checked')).toBe(
      'true',
    );
  });

  it('shows no link, and no way to copy one, when it is given none', () => {
    const { link: _link, ...noLink } = invite;
    show(<TeamInviteView {...noLink} email="a@b.example" />);
    expect(screen.getByText('Send invite')).toBeTruthy();
    expect(screen.queryByText('Or send a link')).toBeNull();
    expect(screen.queryByLabelText('Copy the link')).toBeNull();
  });

  it('copies nothing when no copy is wired, and says Copied once the link is copied', () => {
    show(<TeamInviteView {...invite} onCopy={undefined} />);
    fireEvent.click(screen.getByLabelText('Copy the link'));
    cleanup();
    show(<TeamInviteView {...invite} copied />);
    expect(screen.getByText('Copied')).toBeTruthy();
  });
});

describe('TeamSentView and TeamPersonView', () => {
  it('says who it went to and offers the link, then goes back', () => {
    const onDone = vi.fn();
    show(
      <TeamSentView
        email={sam.email}
        joinsAs="teammate"
        link="https://x.example/j"
        copied
        onBack={noop}
        onCopy={noop}
        onDone={onDone}
      />,
    );
    expect(screen.getByText(/We emailed sam@lumennotes.example/)).toBeTruthy();
    tap('Back to your team');
    expect(onDone).toHaveBeenCalledOnce();
  });

  it('says it with no link when it is given none, and copies through the one it has', () => {
    const onCopy = vi.fn();
    show(<TeamSentView email={sam.email} joinsAs="watcher" onBack={noop} onDone={noop} />);
    // One state line: to whom, and as what (PEOPLE-20).
    expect(screen.getByText(`We emailed ${sam.email}`)).toBeTruthy();
    expect(screen.getByText('Joins as Watcher')).toBeTruthy();
    expect(screen.queryByLabelText('Copy the link')).toBeNull();
    cleanup();
    show(
      <TeamSentView
        email={sam.email}
        joinsAs="watcher"
        link="https://x.example/j"
        onBack={noop}
        onCopy={onCopy}
        onDone={noop}
      />,
    );
    fireEvent.click(screen.getByLabelText('Copy the link'));
    expect(onCopy).toHaveBeenCalledOnce();
    cleanup();
    show(<TeamSentView email={sam.email} joinsAs="watcher" link="x" onBack={noop} onDone={noop} />);
    fireEvent.click(screen.getByLabelText('Copy the link'));
  });

  it('leads a member with the face, the name and the address once; an invite says it waits', () => {
    show(<TeamPersonView {...person} hue={205} />);
    expect(screen.getAllByText('Sam Okafor')).toHaveLength(1);
    expect(screen.getAllByText(sam.email)).toHaveLength(1);
    cleanup();
    show(<TeamPersonView {...person} name={sam.email} pending />);
    expect(screen.getByText('Not joined yet')).toBeTruthy();
    expect(screen.getAllByText(sam.email)).toHaveLength(1);
  });

  it('changes a role, and removes', () => {
    const onRemove = vi.fn();
    const onRole = vi.fn();
    show(<TeamPersonView {...person} onRemove={onRemove} onRole={onRole} />);
    tap('Watcher');
    tap('Remove from team');
    expect(onRole).toHaveBeenCalledWith('watcher');
    expect(onRemove).toHaveBeenCalledOnce();
  });

  it('resends or cancels an invite waiting', () => {
    const onResend = vi.fn();
    const onCancel = vi.fn();
    show(<TeamPersonView {...person} pending resent onResend={onResend} onCancel={onCancel} />);
    expect(screen.getByText('Sent again')).toBeTruthy();
    tap('Send it again');
    tap('Cancel invite');
    expect(onResend).toHaveBeenCalledOnce();
    expect(onCancel).toHaveBeenCalledOnce();
  });
});

describe('Team inside the shell, and in More', () => {
  it('shows each screen with the tab bar around it', () => {
    const shell = { balance: '$1.99', onSelect: noop };
    show(<ShellTeamView {...team} {...shell} />).unmount();
    show(<ShellTeamInviteView {...invite} {...shell} />).unmount();
    show(
      <ShellTeamSentView
        email="a@b.example"
        joinsAs="watcher"
        link="x"
        onBack={noop}
        onCopy={noop}
        onDone={noop}
        {...shell}
      />,
    ).unmount();
    show(<ShellTeamPersonView {...person} {...shell} />);
    expect(screen.getByText('Remove from team')).toBeTruthy();
  });

  it('opens from More', () => {
    const onTeam = vi.fn();
    show(
      <MoreView
        balance="$1.99"
        address="none"
        business="Lumen Notes"
        onBalance={noop}
        onTeam={onTeam}
        onSettings={noop}
      />,
    );
    tap('Team');
    expect(onTeam).toHaveBeenCalledOnce();
  });

  it('never says permissions, RBAC or seat', () => {
    const words = Object.entries(en)
      .filter(([key]) => key.startsWith('app.team.') || key.startsWith('app.more.team'))
      .map(([, value]) => value)
      .join(' ');
    expect(words).not.toMatch(/permission|rbac|\bseat|are you sure/i);
  });
});

describe('the team in the prototype', () => {
  const play = (page: ReturnType<typeof seed>, ...actions: Action[]) =>
    actions.reduce(reduce, page);
  const alone = seed('team-alone');

  it('starts with just her', () => {
    expect(justYou(alone.team)).toBe(true);
    expect(alone.screen).toBe('team');
  });

  it('invites by email: only a real address, and not twice; sending shows Invite sent', () => {
    const typing = play(alone, { type: 'team-invite' }, { type: 'team-email', email: 'nope' });
    expect(canSend(typing.team)).toBe(false);
    expect(play(typing, { type: 'team-send' }).screen).toBe('team-invite');
    const sent = seed('team-sent');
    expect(sent.screen).toBe('team-sent');
    expect(sent.team.invites).toHaveLength(1);
    expect(
      play(sent, { type: 'team-invite' }, { type: 'team-email', email: 'sam.okafor@example.com' })
        .team.email,
    ).toBe('sam.okafor@example.com');
    expect(
      canSend(
        play(sent, { type: 'team-invite' }, { type: 'team-email', email: 'sam.okafor@example.com' })
          .team,
      ),
    ).toBe(false);
    expect(play(sent, { type: 'team-copy' }).team.copied).toBe(true);
    expect(play(sent, { type: 'team-role', role: 'watcher' }).team.role).toBe('watcher');
  });

  it('resends and cancels an invite, and Sam accepts', () => {
    const waiting = seed('team-pending');
    const again = play(
      waiting,
      { type: 'team-open', id: 'invite-1' },
      { type: 'team-resend', id: 'invite-1' },
    );
    expect(again.team.invites[0]?.sent).toBe(2);
    expect(play(again, { type: 'team-cancel', id: 'invite-1' }).team.invites).toEqual([]);
    const joined = seed('team-with-sam');
    expect(joined.team.members.map((m) => m.name)).toEqual(['Maya Torres', 'Sam Okafor']);
    expect(play(waiting, { type: 'team-accept', id: 'nobody' })).toEqual(waiting);
  });

  it('changes a role but never the owner, and removes with Undo but never the owner', () => {
    const open = seed('team-person');
    const watcher = play(open, { type: 'team-set-role', id: 'member-2', role: 'watcher' });
    expect(watcher.team.members[1]?.role).toBe('watcher');
    expect(
      play(open, { type: 'team-set-role', id: 'maya', role: 'watcher' }).team.members[0]?.role,
    ).toBe('owner');
    expect(play(open, { type: 'team-remove', id: 'maya' }).team.members).toHaveLength(2);
    const removed = seed('team-removed');
    expect(removed.screen).toBe('team');
    expect(removed.team.members).toHaveLength(1);
    const back = play(removed, { type: 'team-undo' });
    expect(back.team.members.map((m) => m.id)).toEqual(['maya', 'member-2']);
    expect(back.screen).toBe('team-person');
    expect(play(removed, { type: 'team-dismiss' }).team.removed).toBeNull();
    expect(play(alone, { type: 'team-undo' }).screen).toBe('team');
  });

  it('changes the role of an invite waiting, and has states for inviting', () => {
    const changed = play(seed('team-pending'), {
      type: 'team-set-role',
      id: 'invite-1',
      role: 'watcher',
    });
    expect(changed.team.invites[0]?.role).toBe('watcher');
    expect(seed('team-invite').screen).toBe('team-invite');
  });
});
