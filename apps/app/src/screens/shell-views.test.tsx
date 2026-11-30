import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import en from '../i18n/en.ts';
import es from '../i18n/es.json' with { type: 'json' };
import { AppShell } from './AppShell.tsx';
import { BalanceView } from './BalanceView.tsx';
import { BusinessView } from './BusinessView.tsx';
import { HomeView } from './HomeView.tsx';
import { ImportFileView } from './ImportFileView.tsx';
import { ImportSourceView } from './ImportSourceView.tsx';
import { MoreView, type MoreViewProps } from './MoreView.tsx';
import { PeopleSection } from './PeopleSection.tsx';
import { PeopleView } from './PeopleView.tsx';
import { SectionEmptyView } from './SectionEmptyView.tsx';
import { type Size, SizeProvider } from './size.tsx';

/** Render a view with the app's real words, at the size a phone, tablet or computer has. */
function show(ui: ReactNode, size: Size = 'phone', locale: 'en' | 'es' = 'en') {
  const translator = createI18n({ catalogs: [{ en, es }], locale });
  return render(
    <I18nProvider translator={translator}>
      <SizeProvider size={size}>{ui}</SizeProvider>
    </I18nProvider>,
  );
}

const tap = (words: string) => fireEvent.click(screen.getByText(words));
const noop = () => {};

describe('AppShell', () => {
  it('puts the five sections in a tab bar on a phone, and opens one', () => {
    const onSelect = vi.fn();
    show(
      <AppShell current="home" balance="$1.98" onSelect={onSelect}>
        <span>the screen</span>
      </AppShell>,
    );
    expect(screen.getByText('the screen')).toBeTruthy();
    for (const label of ['Home', 'People', 'Inbox', 'Reaches', 'More']) {
      expect(screen.getByText(label)).toBeTruthy();
    }
    tap('People');
    expect(onSelect).toHaveBeenCalledWith('people');
  });

  it('puts them in a side rail on a tablet, with no balance', () => {
    const onSelect = vi.fn();
    show(
      <AppShell current="people" balance="$1.98" onSelect={onSelect}>
        <span>the screen</span>
      </AppShell>,
      'tablet',
    );
    tap('More');
    expect(onSelect).toHaveBeenCalledWith('more');
    expect(screen.queryByText('$1.98')).toBeNull();
  });

  it('shows the balance at the foot of the wide rail on a computer', () => {
    show(
      <AppShell current="home" balance="$1.98" onSelect={noop}>
        <span>the screen</span>
      </AppShell>,
      'desktop',
    );
    expect(screen.getByText('$1.98')).toBeTruthy();
  });

  it('says the sections in Spanish', () => {
    show(
      <AppShell current="home" balance="$1.98" onSelect={noop}>
        <span>pantalla</span>
      </AppShell>,
      'phone',
      'es',
    );
    expect(screen.getByText('Inicio')).toBeTruthy();
    expect(screen.getByText('Más')).toBeTruthy();
  });
});

const more: MoreViewProps = {
  balance: '$1.98',
  address: 'none',
  business: 'Lumen Notes',
  onBalance: noop,
  onAddress: noop,
  onBusiness: noop,
  onSettings: noop,
};

describe('MoreView', () => {
  it('lists Balance, Your address, Your business and Settings, and opens each', () => {
    const calls = {
      onBalance: vi.fn(),
      onAddress: vi.fn(),
      onBusiness: vi.fn(),
      onSettings: vi.fn(),
    };
    show(<MoreView {...more} {...calls} />);
    tap('Balance');
    tap('Your address');
    tap('Your business');
    tap('Settings');
    for (const call of Object.values(calls)) expect(call).toHaveBeenCalledOnce();
  });

  it('says where her address is', () => {
    const first = show(<MoreView {...more} />);
    expect(screen.getByText('Not yet')).toBeTruthy();
    first.unmount();
    const second = show(<MoreView {...more} address="ready" />);
    expect(screen.getByText('Connected')).toBeTruthy();
    second.unmount();
    show(<MoreView {...more} address="skipped" />);
    expect(screen.getByText('Skipped for now')).toBeTruthy();
  });
});

describe('More with only the screens that exist', () => {
  it('leaves out Your address and Your business until they have a screen', () => {
    show(
      <MoreView balance="$2.00" address="none" business="" onBalance={noop} onSettings={noop} />,
    );
    expect(screen.getByText('Balance')).toBeTruthy();
    expect(screen.getByText('Settings')).toBeTruthy();
    expect(screen.queryByText('Your address')).toBeNull();
    expect(screen.queryByText('Your business')).toBeNull();
  });
});

describe('a new workspace on Home', () => {
  const fresh = {
    name: 'Maya',
    today: 'Saturday, November 14',
    balance: '$2.00',
    siteRead: false,
    emailSent: false,
    next: 'website',
    onBalance: noop,
    onNext: noop,
  } as const;

  it('offers reading the website', () => {
    show(<HomeView {...fresh} />);
    expect(screen.getByText('Paste your website')).toBeTruthy();
  });

  it('says it in Spanish', () => {
    show(<HomeView {...fresh} />, 'phone', 'es');
    expect(screen.getByText('Pegar mi sitio web')).toBeTruthy();
  });
});

describe('SectionEmptyView', () => {
  it('says calmly what will be there', () => {
    show(
      <SectionEmptyView
        title="Inbox"
        icon="message-square-text"
        headline="Replies from your people will land here"
        body="Nothing to do yet."
      />,
    );
    expect(screen.getByText('Replies from your people will land here')).toBeTruthy();
    expect(screen.getByText('Nothing to do yet.')).toBeTruthy();
  });

  it('offers a retry when it did not load', () => {
    const onRetry = vi.fn();
    show(
      <SectionEmptyView
        title="Inbox"
        icon="message-square-text"
        headline="h"
        body="b"
        load="error"
        onRetry={onRetry}
      />,
    );
    tap('Try again');
    expect(onRetry).toHaveBeenCalledOnce();
  });
});

describe('BalanceView', () => {
  it('shows what is left and goes back to More', () => {
    const onBack = vi.fn();
    show(<BalanceView balance="$1.98" rate="$0.0001" onBack={onBack} />);
    expect(screen.getByText('$1.98')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(onBack).toHaveBeenCalledOnce();
  });
});

describe('BusinessView', () => {
  it('shows what we understood, and reads the website again', () => {
    const onReread = vi.fn();
    show(
      <BusinessView
        name="Lumen Notes"
        line="Notes that sort themselves."
        tone="Warm and plain."
        questions={['Can I try it first?']}
        onBack={noop}
        onReread={onReread}
      />,
    );
    expect(screen.getByText('Notes that sort themselves.')).toBeTruthy();
    tap('Read my website again');
    expect(onReread).toHaveBeenCalledOnce();
  });
});

describe('PeopleSection', () => {
  it('shows the list, and a hint beside it on a tablet until someone is chosen', () => {
    show(<PeopleSection list={<span>the list</span>} />, 'tablet');
    expect(screen.getByText('the list')).toBeTruthy();
    expect(screen.getByText('Pick a person to see them here.')).toBeTruthy();
  });

  it('shows the person beside the list on a tablet', () => {
    show(<PeopleSection list={<span>the list</span>} detail={<span>the person</span>} />, 'tablet');
    expect(screen.getByText('the list')).toBeTruthy();
    expect(screen.getByText('the person')).toBeTruthy();
  });

  it('pushes the person over the list on a phone', () => {
    show(<PeopleSection list={<span>the list</span>} detail={<span>the person</span>} />);
    expect(screen.getByText('the person')).toBeTruthy();
    expect(screen.queryByText('the list')).toBeNull();
  });
});

const peopleList = {
  total: '300',
  agreed: '287',
  rows: [
    {
      id: 'p1',
      name: 'Priya Nair',
      tags: 'beta user',
      consent: 'agreed',
      consentLabel: 'Said yes',
    },
  ],
  search: '',
  tag: 'all',
  tags: [
    { id: 'all', label: 'Everyone' },
    { id: 'paying', label: 'paying' },
  ],
  onSearch: noop,
  onTag: noop,
  onOpen: noop,
  onImport: noop,
  onConsent: noop,
} as const;

describe('a section top screen', () => {
  it('shows its title once, as the heading, with no bar title above it', () => {
    show(<PeopleView {...peopleList} />);
    expect(screen.getAllByText('Your people')).toHaveLength(1);
  });

  it('says how many people and how many agreed in one line, which opens who agreed', () => {
    const onConsent = vi.fn();
    show(<PeopleView {...peopleList} onConsent={onConsent} />);
    tap('300 people · 287 agreed to email');
    expect(onConsent).toHaveBeenCalledOnce();
  });

  it('filters by tag with chips', () => {
    const onTag = vi.fn();
    show(<PeopleView {...peopleList} onTag={onTag} />);
    tap('paying');
    expect(onTag).toHaveBeenCalledWith('paying');
  });
});

const file = {
  columns: [],
  fields: [],
  onBack: noop,
  onPick: noop,
  onEdit: noop,
  onCloseEdit: noop,
  onMatch: noop,
  onReview: noop,
} as const;

describe('Close on a task', () => {
  it('closes at once when nothing would be lost', () => {
    const onClose = vi.fn();
    show(<ImportFileView {...file} onClose={onClose} />);
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('asks first when a file was picked, and leaves only when she says so', () => {
    const onClose = vi.fn();
    show(<ImportFileView {...file} file="beta-users.csv" onClose={onClose} />);
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByText('Leave without finishing?')).toBeTruthy();
    tap('Leave');
    expect(onClose).toHaveBeenCalledOnce();
  });
});

describe('Home on a computer', () => {
  it('keeps the greeting and the next step, and leaves the balance to the rail', () => {
    show(
      <AppShell current="home" balance="$1.98" onSelect={noop}>
        <HomeView
          name="Maya"
          today="Wednesday, November 18"
          balance="$1.98"
          siteRead
          emailSent
          next="people"
          onBalance={noop}
          onNext={noop}
        />
      </AppShell>,
      'desktop',
    );
    expect(screen.getByText('Hello, Maya')).toBeTruthy();
    expect(screen.getByText('Next: bring in your people')).toBeTruthy();
    expect(screen.getAllByText('$1.98')).toHaveLength(1);
  });
});

describe('a task on a phone', () => {
  it('is full screen with a Close that ends it, and no tab bar', () => {
    const onClose = vi.fn();
    show(<ImportSourceView onClose={onClose} onSource={noop} />);
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledOnce();
    expect(screen.queryByText('Reaches')).toBeNull();
  });
});
