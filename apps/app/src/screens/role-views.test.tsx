// Each role sees only what it can do (C-125, polish PC-11): the Owner's line, the views a Watcher
// reads, a write that didn't go through, a mail a teammate holds, and the words a Teammate reads.
import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { OwnerLineShowcase } from '../../../../design/components/OwnerLine.showcase.tsx';
import en from '../i18n/en.ts';
import es from '../i18n/es.json' with { type: 'json' };
import { BalanceView } from './BalanceView.tsx';
import { drawRows } from './balance.ts';
import { FailedToast, failedOf } from './failed.tsx';
import { HomeView, type HomeViewProps } from './HomeView.tsx';
import { type AiFacts, aiShownOf } from './inbox-ai-props.ts';
import type { Member } from './inbox-data.ts';
import { LineMessages } from './LineMessages.tsx';
import { MoreView } from './MoreView.tsx';
import { PeopleView, type PeopleViewProps } from './PeopleView.tsx';
import { type Size, SizeProvider } from './size.tsx';
import { TopicsView, type TopicsViewProps } from './TopicsView.tsx';
import { TopicView, type TopicViewProps } from './TopicView.tsx';

const translator = createI18n({ catalogs: [{ en, es }], locale: 'en' });
const t = translator.forLocale('en');

function show(ui: ReactNode, size: Size = 'phone') {
  return render(
    <I18nProvider translator={translator}>
      <SizeProvider size={size}>{ui}</SizeProvider>
    </I18nProvider>,
  );
}

const noop = () => {};
const maya = { name: 'Maya Torres', first: 'Maya' };

describe('a write that did not go through (C-125)', () => {
  it('says a refusal names the role, anything else that nothing changed, and nothing when it went', () => {
    const refused = Object.assign(new Error('no'), { status: 403 });
    expect(failedOf(t, null, refused)).toBe('Your role can’t change that, so nothing changed.');
    expect(failedOf(t, new Error('down'))).toBe('That didn’t go through, so nothing changed.');
    expect(failedOf(t, null, undefined)).toBeUndefined();
  });

  it('is one toast over the page, closed with Close, and none when nothing failed', () => {
    const onDismiss = vi.fn();
    const first = show(
      <FailedToast message="That didn’t go through, so nothing changed." onDismiss={onDismiss} />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onDismiss).toHaveBeenCalledOnce();
    first.unmount();
    const none = show(<FailedToast />);
    expect(none.container.textContent).toBe('');
  });
});

describe('OwnerLine (PEOPLE-09)', () => {
  it('shows one line and one that wraps, each with the Owner’s face', () => {
    show(<OwnerLineShowcase />);
    expect(screen.getByText('Maya, the Owner, adds money to this workspace.')).toBeTruthy();
    expect(screen.getByText(/Copies and forgetting are Maya’s to do/)).toBeTruthy();
  });
});

const people: PeopleViewProps = {
  total: '300',
  agreed: '287',
  rows: [
    { id: 'p1', name: 'Priya Nair', tags: 'beta user', consent: 'agreed', consentLabel: 'Agreed' },
  ],
  search: '',
  tag: 'all',
  tags: [{ id: 'all', label: 'Everyone' }],
  onSearch: noop,
  onTag: noop,
  onOpen: noop,
  onImport: noop,
  onConsent: noop,
  readOnly: true,
  owner: maya,
};
const watching = 'Maya and the team bring people in and sort them. You read and add notes.';

describe('People as a Watcher (PEOPLE-01)', () => {
  it('offers no way to bring people in, on a phone or the desk, and says who does', () => {
    const phone = show(<PeopleView {...people} />);
    expect(screen.queryByText('Bring in people')).toBeNull();
    expect(screen.getByText(watching)).toBeTruthy();
    phone.unmount();
    show(<PeopleView {...people} />, 'tablet');
    expect(screen.queryByRole('button', { name: 'Bring in people' })).toBeNull();
    expect(screen.getByText(watching)).toBeTruthy();
  });

  it('says nobody is in yet, with no way in of their own', () => {
    show(<PeopleView {...people} empty />);
    expect(screen.getByText('No one is here yet')).toBeTruthy();
    expect(screen.queryByText('Bring in people')).toBeNull();
  });
});

const topics: TopicsViewProps = {
  rows: [{ id: 'newsletter', label: 'Newsletter', agreed: '287' }],
  removed: 'Beta invites',
  readOnly: true,
  onBack: noop,
  onAdd: noop,
  onOpen: noop,
  onRestore: noop,
};

describe('Topics as a Watcher (PEOPLE-01)', () => {
  it('offers no Add a topic and no Undo, and says a failed Undo in one toast', () => {
    const first = show(<TopicsView {...topics} />);
    expect(screen.getByText('Newsletter')).toBeTruthy();
    expect(screen.queryByText('Add a topic')).toBeNull();
    expect(screen.queryByText('Undo')).toBeNull();
    first.unmount();
    const onFailedDismiss = vi.fn();
    show(
      <TopicsView
        {...topics}
        readOnly={false}
        failed="That didn’t go through, so nothing changed."
        onFailedDismiss={onFailedDismiss}
      />,
    );
    expect(screen.getByText('Add a topic')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onFailedDismiss).toHaveBeenCalledOnce();
  });
});

const topic: TopicViewProps = {
  title: 'Beta invites',
  count: 'Nobody has answered yet',
  from: 'Their answers show up here.',
  people: [],
  editName: 'Beta invites',
  editAbout: 'First look at new features, a few times a year.',
  changed: true,
  canSave: true,
  removable: true,
  ask: {
    who: '287 people',
    when: 'tomorrow at 10 AM their time',
    cost: 'at most $0.04',
    asked: false,
  },
  onBack: noop,
  onName: noop,
  onAbout: noop,
  onSave: noop,
  onPerson: noop,
  onRemove: noop,
};

describe('A topic as a Watcher, and its ask (PEOPLE-01, PEOPLE-02)', () => {
  it('reads its words as text, with no field, Save, Remove or ask', () => {
    show(<TopicView {...topic} readOnly onAsk={noop} />);
    expect(screen.getByText('First look at new features, a few times a year.')).toBeTruthy();
    expect(screen.queryByLabelText('Topic name')).toBeNull();
    expect(screen.queryByText('Save changes')).toBeNull();
    expect(screen.queryByText('Remove this topic')).toBeNull();
    expect(screen.queryByText('Ask 287 people')).toBeNull();
  });

  it('draws no ask until it can go, and leads with it once it can', () => {
    const first = show(<TopicView {...topic} />);
    expect(screen.queryByText('Ask 287 people')).toBeNull();
    expect(screen.getByText('Save changes')).toBeTruthy();
    first.unmount();
    const onAsk = vi.fn();
    show(<TopicView {...topic} onAsk={onAsk} />);
    fireEvent.click(screen.getByText('Ask 287 people'));
    expect(onAsk).toHaveBeenCalledOnce();
  });
});

const home: HomeViewProps = {
  name: 'Dalia',
  today: 'Wednesday, November 18',
  balance: '$1.94',
  siteRead: true,
  emailSent: true,
  peopleCount: 0,
  domain: 'ready',
  next: 'people',
  onBalance: noop,
  onNext: noop,
};

describe('Home’s done line (PEOPLE-13)', () => {
  it('says two domains connected, drops them while one needs a fix, and is the Owner’s alone', () => {
    const two = show(<HomeView {...home} domains={2} />);
    expect(
      screen.getByText('Done: website read, first email sent, and your own addresses connected'),
    ).toBeTruthy();
    two.unmount();
    const held = show(<HomeView {...home} domains={2} domainHeld />);
    expect(screen.getByText('Done: website read and first email sent')).toBeTruthy();
    held.unmount();
    show(<HomeView {...home} owner={false} />);
    expect(screen.queryByText(/^Done:/)).toBeNull();
  });
});

describe('A held line with no messages yet (PEOPLE-13)', () => {
  it('says its mail still arrives, never that it waits for a domain', () => {
    show(<LineMessages messages={[]} status="held" />);
    expect(screen.getByText('Nothing yet. Mail to it still arrives here.')).toBeTruthy();
  });
});

describe('Balance as a Teammate reads it (PEOPLE-09)', () => {
  it('names the workspace, says who adds money with her face, and names the setup for the workspace', () => {
    show(
      <BalanceView
        balance="$1.94"
        rate="$0.0001"
        owner={maya}
        workspaceName="Lumen Notes"
        draws={drawRows(
          t,
          'en',
          [
            { id: 'e1', kind: 'credit', what: 'starter', cents: 200, at: '2026-11-14T13:50:00Z' },
            { id: 'e3', kind: 'free', what: 'firstEmail', cents: 0, at: '2026-11-14T14:02:00Z' },
            { id: 'e4', kind: 'draw', what: 'update', cents: 3, at: '2026-11-18T15:00:00Z' },
          ],
          'Maya',
        )}
        onBack={noop}
      />,
    );
    expect(screen.getByText('Lumen Notes’s balance')).toBeTruthy();
    expect(screen.getByText('Maya, the Owner, adds money to this workspace.')).toBeTruthy();
    expect(screen.getByText(/our cost plus 20%/)).toBeTruthy();
    expect(screen.queryByText(/your balance/i)).toBeNull();
    expect(screen.getByText('Starter credit')).toBeTruthy();
    expect(screen.getByText('First email, to Maya')).toBeTruthy();
    expect(screen.getByText('An update to your people')).toBeTruthy();
  });
});

describe('More as a Teammate reads it (PEOPLE-09)', () => {
  it('names the address and the business as the workspace’s, and the Owner’s as her own', () => {
    const more = {
      balance: '$1.94',
      address: 'ready' as const,
      business: 'Lumen Notes',
      onBalance: noop,
      onAddress: noop,
      onBusiness: noop,
      onSettings: noop,
    };
    const team = show(<MoreView {...more} workspaceName="Lumen Notes" />);
    expect(screen.getByText('Lumen Notes’s address')).toBeTruthy();
    expect(screen.getByText('So emails come from the team')).toBeTruthy();
    expect(screen.getByText('The business')).toBeTruthy();
    expect(screen.getByText('This workspace')).toBeTruthy();
    expect(screen.queryByText('Your address')).toBeNull();
    team.unmount();
    show(<MoreView {...more} />);
    expect(screen.getByText('Your address')).toBeTruthy();
    expect(screen.getByText('Your business')).toBeTruthy();
    expect(screen.getByText('Your workspace')).toBeTruthy();
  });
});

const sam: Member = { id: 'u2', name: 'Sam Okafor', first: 'Sam', role: 'teammate' };
const me: Member = { id: 'u1', name: 'Maya Torres', first: 'Maya', role: 'owner' };
const facts = (holder: string | null, setting: 'suggest' | 'ask' = 'suggest'): AiFacts => ({
  ai: {
    status: 'on',
    sort: {
      kind: 'angry',
      sure: 'high',
      why: 'Upset about a charge.',
      filed: false,
      costMicros: 2000,
      drafted: true,
      dial: { kind: 'angry', setting },
    },
    remember: true,
    forMate: null,
    draft: {
      id: 'd1',
      state: 'ready',
      body: 'Hi Kofi, I’m sorry.',
      sure: 'high',
      why: 'From your refunds page',
      followUp: false,
      remembered: false,
    },
  },
  locale: 'en',
  now: Date.parse('2026-11-26T15:00:00Z'),
  members: [me, sam],
  me,
  first: 'Kofi',
  replied: undefined,
  holder,
  open: false,
  asked: null,
  someone: 'Someone',
  dialWords: (kind, word) => ({ label: kind, setting: word }),
});

describe('A mail a teammate holds (INBOX-03), and a dial that sends (HOME-13)', () => {
  it('says who holds it, with no draft for her to use and nothing one tap sends', () => {
    const held = aiShownOf(facts('u2', 'ask')).draft;
    expect(held).toMatchObject({ state: 'held', holder: 'Sam' });
    expect(held?.ask).toBeUndefined();
    expect(held?.kind).toBe('angry');
    // Her own, or nobody's: the draft is hers to use, and Ask first sends it in one tap.
    expect(aiShownOf(facts('u1')).draft?.state).toBe('ready');
    expect(aiShownOf(facts(null, 'ask')).draft).toMatchObject({ state: 'ready', ask: true });
  });

  it('says the dial is Ask first, so the thread can say one tap sends it', () => {
    expect(aiShownOf(facts(null, 'ask')).sort?.dial).toMatchObject({ ask: true, off: false });
    expect(aiShownOf(facts(null)).sort?.dial).toMatchObject({ ask: false, off: false });
  });
});
