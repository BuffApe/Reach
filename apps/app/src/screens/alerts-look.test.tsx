import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import en from '../i18n/en.ts';
import es from '../i18n/es.json' with { type: 'json' };
import { type AlertKind, AlertsView, type AlertsViewProps } from './AlertsView.tsx';
import { JoinView, type JoinViewProps, shortAddress } from './JoinView.tsx';
import { MoreView } from './MoreView.tsx';
import { ResultsReplies } from './ResultsReplies.tsx';
import { ShellAlertsView } from './shell-sendas-views.tsx';
import { type Size, SizeProvider } from './size.tsx';
import { UpdateResultsView } from './UpdateResultsView.tsx';

function show(ui: ReactNode, size: Size = 'phone', locale: 'en' | 'es' = 'en') {
  const translator = createI18n({ catalogs: [{ en, es }], locale });
  return render(
    <I18nProvider translator={translator}>
      <SizeProvider size={size}>{ui}</SizeProvider>
    </I18nProvider>,
  );
}

const noop = () => {};
const tap = (words: string | RegExp) => fireEvent.click(screen.getByText(words));

const kinds: AlertKind[] = ['mine', 'mention', 'reminder', 'handed', 'paused', 'milestone'];
const alerts: AlertsViewProps = {
  kinds: kinds.map((id) => ({ id, on: true })),
  none: false,
  phone: 'allowed',
  quiet: { on: true, from: '21:00', to: '07:00' },
  address: 'maya@lumennotes.example',
  milestone: '100',
  onBack: noop,
  onKind: noop,
  onAll: noop,
  onQuiet: noop,
  onQuietFrom: noop,
  onQuietTo: noop,
  onAllow: noop,
};

describe('Alerts (C-024)', () => {
  it('lists what buzzes her phone, and turns one off', () => {
    const onKind = vi.fn();
    show(<AlertsView {...alerts} onKind={onKind} />);
    for (const words of [
      'Mail to your own address',
      'A mention in a note',
      'A reminder that came due',
      'A conversation handed to you',
      'A sending pause',
      'A milestone',
    ]) {
      expect(screen.getByText(words)).toBeTruthy();
    }
    expect(screen.getByText('Anything that comes to maya@lumennotes.example.')).toBeTruthy();
    expect(screen.getByText('Like “100 confirmed”.')).toBeTruthy();
    fireEvent.click(screen.getByLabelText('A milestone'));
    expect(onKind).toHaveBeenCalledWith('milestone', false);
  });

  it('says a push is free and carries no message words', () => {
    show(<AlertsView {...alerts} />);
    expect(screen.getByText(/never show the words of a message/)).toBeTruthy();
    expect(screen.getByText(/Each person on the team picks their own/)).toBeTruthy();
  });

  it('turns all off at once: nothing buzzes, and the kinds wait', () => {
    const onAll = vi.fn();
    const first = show(<AlertsView {...alerts} onAll={onAll} />);
    fireEvent.click(screen.getByLabelText('Buzz your phone'));
    expect(onAll).toHaveBeenCalledWith(false);
    first.unmount();
    show(<AlertsView {...alerts} none />);
    expect(screen.getByText(/Nothing buzzes, and everything still waits in Reach/)).toBeTruthy();
  });

  it('has quiet hours, from and to, and turns them off', () => {
    const onQuiet = vi.fn();
    const first = show(<AlertsView {...alerts} onQuiet={onQuiet} />);
    expect(screen.getByText('From')).toBeTruthy();
    expect(screen.getByText('To')).toBeTruthy();
    fireEvent.click(screen.getByLabelText('Quiet hours'));
    expect(onQuiet).toHaveBeenCalledWith(false);
    first.unmount();
    show(<AlertsView {...alerts} quiet={{ ...alerts.quiet, on: false }} />);
    expect(screen.queryByText('From')).toBeNull();
  });

  it('the phone hasn’t allowed notifications: says so, with the way to allow', () => {
    const onAllow = vi.fn();
    show(<AlertsView {...alerts} phone="blocked" onAllow={onAllow} />);
    expect(screen.getByText(/hasn’t allowed notifications/)).toBeTruthy();
    tap('Allow on this phone');
    expect(onAllow).toHaveBeenCalledOnce();
  });

  it('offline: changes wait', () => {
    show(<AlertsView {...alerts} offline />);
    expect(screen.getByText('Changes wait until you’re back online.')).toBeTruthy();
  });

  it('opens from More, inside the shell, and in Spanish', () => {
    const onAlerts = vi.fn();
    const first = show(
      <MoreView
        balance="$1.98"
        address="ready"
        business="Lumen Notes"
        onBalance={noop}
        onAlerts={onAlerts}
        onSettings={noop}
      />,
    );
    tap('Alerts');
    expect(onAlerts).toHaveBeenCalledOnce();
    first.unmount();
    const second = show(<ShellAlertsView {...alerts} balance="$1.98" onSelect={noop} />, 'desktop');
    expect(screen.getByText('What buzzes it')).toBeTruthy();
    second.unmount();
    show(<AlertsView {...alerts} />, 'phone', 'es');
    expect(screen.getByText('Notificaciones')).toBeTruthy();
  });
});

describe('Replies with their kind (C-023)', () => {
  const replies = [
    {
      id: 'r1',
      name: 'Priya Nair',
      kind: 'conversation',
      words: 'Does the export keep my tags?',
      time: 'Nov 19',
    },
    {
      id: 'r2',
      name: 'Jonas Berg',
      kind: 'unsubscribe',
      words: 'Please unsubscribe me.',
      time: 'Nov 19',
    },
    { id: 'r3', name: 'Theo Park', kind: 'stop', words: 'STOP', time: 'Nov 20' },
  ] as const;

  it('says what each became; a conversation opens, an honored one does not', () => {
    const onReply = vi.fn();
    show(<ResultsReplies replies={replies} onReply={onReply} />, 'desktop');
    expect(screen.getByText('“Does the export keep my tags?”')).toBeTruthy();
    expect(screen.getByText('A conversation in your inbox')).toBeTruthy();
    expect(screen.getByText('Unsubscribed at once')).toBeTruthy();
    expect(screen.getByText('Stopped at once')).toBeTruthy();
    tap('Priya Nair');
    expect(onReply).toHaveBeenCalledWith('r1');
    tap('Jonas Berg');
    expect(onReply).toHaveBeenCalledOnce();
  });

  it('sits in the results, under the numbers; none, and there is no list', () => {
    const onReply = vi.fn();
    const results = {
      subject: 'The CSV export is live',
      sent: 'Sent Nov 19, 2026 · 287 people',
      repliesNote: 'Replies to hello@lumennotes.example land in your inbox.',
      figures: [{ id: 'replied', label: 'Replies', value: '3' }],
      onBack: noop,
      onResume: noop,
    };
    const first = show(<UpdateResultsView {...results} replies={replies} onReply={onReply} />);
    tap('Priya Nair');
    expect(onReply).toHaveBeenCalledWith('r1');
    first.unmount();
    show(<UpdateResultsView {...results} replies={[]} />);
    expect(screen.queryByText('Priya Nair')).toBeNull();
  });
});

const join: JoinViewProps = {
  state: 'invite',
  inviter: { name: 'Maya Torres', first: 'Maya', hue: 32 },
  business: 'Lumen Notes',
  role: 'teammate',
  email: 'sam.okafor@example.com',
  code: '',
  days: '14',
  onJoin: noop,
  onProvider: noop,
  onCode: noop,
  onConfirm: noop,
  onOpen: noop,
  onAsk: noop,
  onSignIn: noop,
};

describe('Join from the invitation (C-124)', () => {
  it('the invitation: who, to what, as what, for which address; join or another way', () => {
    const onJoin = vi.fn();
    const onProvider = vi.fn();
    show(<JoinView {...join} onJoin={onJoin} onProvider={onProvider} />);
    expect(screen.getByText('Maya Torres invited you to Lumen Notes')).toBeTruthy();
    expect(screen.getByText('As a Teammate: sends and answers email')).toBeTruthy();
    expect(screen.getByText('For sam.okafor@example.com')).toBeTruthy();
    // One primary that says what it does; Google and Apple are quiet under the words (PEOPLE-19).
    tap('Email a code to sam.okafor@…');
    expect(onJoin).toHaveBeenCalledOnce();
    expect(screen.getByText('Or continue with')).toBeTruthy();
    tap('Google');
    tap('Apple');
    expect(onProvider.mock.calls).toEqual([['google'], ['apple']]);
  });

  it('the code: joins once six digits are in, and says when it doesn’t match', () => {
    const onConfirm = vi.fn();
    const first = show(<JoinView {...join} state="code" code="12" onConfirm={onConfirm} />);
    // No label over the field: the hint in it says what it is.
    expect(screen.queryByText('Six-digit code')).toBeNull();
    expect(screen.getByPlaceholderText('Six-digit code')).toBeTruthy();
    tap('Join Lumen Notes');
    expect(onConfirm).not.toHaveBeenCalled();
    first.unmount();
    show(<JoinView {...join} state="code" code="730541" wrongCode onConfirm={onConfirm} />);
    expect(screen.getByText(/That code doesn't match/)).toBeTruthy();
    tap('Join Lumen Notes');
    expect(onConfirm).toHaveBeenCalledOnce();
  });

  it('joined: opens the shared Home, and keeps a workspace of his own', () => {
    const onOpen = vi.fn();
    show(<JoinView {...join} state="joined" ownWorkspace="Okafor Studio" onOpen={onOpen} />);
    expect(screen.getByText('You’re on the Lumen Notes team')).toBeTruthy();
    expect(screen.getByText(/Okafor Studio, your own workspace, is kept/)).toBeTruthy();
    tap('Open Lumen Notes');
    expect(onOpen).toHaveBeenCalledOnce();
  });

  it('cuts an address on a button to its name and the @, and leaves anything else whole', () => {
    expect(shortAddress('sam.okafor@example.com')).toBe('sam.okafor@…');
    expect(shortAddress('sam')).toBe('sam');
    expect(shortAddress('sam@')).toBe('sam@');
  });

  it('expired or cancelled: says to ask Maya, with no button that isn’t built', () => {
    const a = show(<JoinView {...join} state="expired" />);
    expect(
      screen.getByText('Invitations last 14 days. Ask Maya to invite you again.'),
    ).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
    a.unmount();
    show(<JoinView {...join} state="cancelled" />);
    expect(screen.getByText('Maya cancelled this invitation')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('another address or already used: sign in with the right one, or ask', () => {
    const onSignIn = vi.fn();
    const onAsk = vi.fn();
    const a = show(
      <JoinView
        {...join}
        state="other"
        signedInAs="ada.mensah@example.com"
        onSignIn={onSignIn}
        onAsk={onAsk}
      />,
    );
    expect(
      screen.getByText(
        'Signed in as ada.mensah@example.com. This invitation is for sam.okafor@example.com.',
      ),
    ).toBeTruthy();
    tap('Sign in as sam.okafor@…');
    tap('Ask Maya to invite this address');
    expect(onSignIn).toHaveBeenCalledOnce();
    expect(onAsk).toHaveBeenCalledOnce();
    a.unmount();
    const b = show(<JoinView {...join} state="other" signedInAs="ada@x.example" asked />);
    expect(screen.getByText(/We told Maya/)).toBeTruthy();
    expect(screen.queryByText('Ask Maya to invite this address')).toBeNull();
    b.unmount();
    show(<JoinView {...join} state="used" />, 'desktop', 'es');
    expect(screen.getByText('Esta invitación ya se usó')).toBeTruthy();
  });
});
