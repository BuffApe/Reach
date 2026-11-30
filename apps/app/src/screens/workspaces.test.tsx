import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import en from '../i18n/en.ts';
import es from '../i18n/es.json' with { type: 'json' };
import { AppShell } from './AppShell.tsx';
import { BalanceView } from './BalanceView.tsx';
import { HomeView } from './HomeView.tsx';
import { MoreView } from './MoreView.tsx';
import { type Size, SizeProvider } from './size.tsx';
import { WorkspacesView } from './WorkspacesView.tsx';

/** Render a view with the app's real words, at the size a phone, tablet or computer has. */
function show(ui: ReactNode, size: Size = 'phone', locale: 'en' | 'es' = 'en') {
  const translator = createI18n({ catalogs: [{ en, es }], locale });
  return render(
    <I18nProvider translator={translator}>
      <SizeProvider size={size}>{ui}</SizeProvider>
    </I18nProvider>,
  );
}

const noop = () => {};
const lumen = { id: 'team', name: 'Lumen Notes', line: 'Teammate · Maya’s team' };
const okafor = { id: 'own', name: 'Okafor Studio', line: 'Owner · Your own' };

describe('the workspaces (C-126)', () => {
  it('lists each with its role, checks the open one, and opens another', () => {
    const onOpen = vi.fn();
    show(
      <WorkspacesView
        workspaces={[
          { ...lumen, open: true },
          { ...okafor, open: false },
        ]}
        onBack={noop}
        onOpen={onOpen}
      />,
    );
    expect(screen.getByText('Workspaces')).toBeTruthy();
    expect(screen.getByText('Teammate · Maya’s team')).toBeTruthy();
    // The open one doesn't press: it is already open.
    fireEvent.click(screen.getByText('Lumen Notes'));
    expect(onOpen).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('Okafor Studio'));
    expect(onOpen).toHaveBeenCalledWith('own');
  });

  it('opens none while offline, since opening needs the connection', () => {
    const onOpen = vi.fn();
    show(
      <WorkspacesView
        workspaces={[
          { ...lumen, open: true },
          { ...okafor, open: false },
        ]}
        offline
        onBack={noop}
        onOpen={onOpen}
      />,
    );
    fireEvent.click(screen.getByText('Okafor Studio'));
    expect(onOpen).not.toHaveBeenCalled();
  });

  it('says it in Spanish', () => {
    show(
      <WorkspacesView workspaces={[{ ...okafor, open: true }]} onBack={noop} onOpen={noop} />,
      'phone',
      'es',
    );
    expect(screen.getByText('Espacios de trabajo')).toBeTruthy();
  });
});

describe('More names the workspace open, when there is another', () => {
  const more = {
    balance: '$1.94',
    address: 'none' as const,
    business: 'Lumen Notes',
    onBalance: noop,
    onSettings: noop,
  };

  it('puts it first, with his role and Switch', () => {
    const onSwitch = vi.fn();
    show(<MoreView {...more} switcher={{ name: 'Lumen Notes', line: lumen.line, onSwitch }} />);
    expect(screen.getByText(lumen.line)).toBeTruthy();
    fireEvent.click(screen.getByText('Switch'));
    expect(onSwitch).toHaveBeenCalledOnce();
  });

  it('is as it was with only one', () => {
    show(<MoreView {...more} />);
    expect(screen.queryByText('Switch')).toBeNull();
  });
});

describe('the rail names the workspace open', () => {
  it('switches from its head on a computer when there is another', () => {
    const onSwitch = vi.fn();
    show(
      <AppShell
        current="home"
        balance="$1.94"
        onSelect={noop}
        workspace={{ name: 'Okafor Studio', onSwitch }}
      >
        {null}
      </AppShell>,
      'desktop',
    );
    fireEvent.click(screen.getByText('Okafor Studio'));
    expect(onSwitch).toHaveBeenCalledOnce();
  });

  it('only names it when it is the only one, and says Reach with none given', () => {
    show(
      <AppShell current="home" balance="$1.94" onSelect={noop} workspace={{ name: 'Lumen Notes' }}>
        {null}
      </AppShell>,
      'desktop',
    );
    expect(screen.getByText('Lumen Notes')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Lumen Notes' })).toBeNull();
    show(
      <AppShell current="home" balance="$1.94" onSelect={noop}>
        {null}
      </AppShell>,
      'desktop',
    );
    expect(screen.getByText('Reach')).toBeTruthy();
  });
});

describe('what a role can’t use is not offered', () => {
  it('a Teammate sees the balance, no Add money, and who adds it', () => {
    show(
      <BalanceView
        balance="$1.94"
        rate="$0.0001"
        onBack={noop}
        owner={{ name: 'Maya Torres', first: 'Maya', hue: 32 }}
      />,
    );
    expect(screen.queryByText('Add money')).toBeNull();
    expect(screen.getByText('Maya, the Owner, adds money to this workspace.')).toBeTruthy();
  });
});

describe('Home says once that a team dropped off', () => {
  it('shows the notice and lets him dismiss it', () => {
    const onNotice = vi.fn();
    show(
      <HomeView
        name="Sam"
        today="Saturday, November 21"
        balance="$1.99"
        siteRead
        emailSent
        next="people"
        onNext={noop}
        onBalance={noop}
        notice={{
          title: 'No longer on Lumen Notes',
          body: 'You’re no longer on its team, so Reach opened Okafor Studio, your own workspace.',
        }}
        onNotice={onNotice}
      />,
    );
    expect(screen.getByText('No longer on Lumen Notes')).toBeTruthy();
    fireEvent.click(screen.getByText('Dismiss'));
    expect(onNotice).toHaveBeenCalledOnce();
  });
});
