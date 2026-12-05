import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import en from '../i18n/en.ts';
import es from '../i18n/es.json' with { type: 'json' };
import { ConsentView, type ConsentViewProps } from './ConsentView.tsx';
import { DomainView, type DomainViewProps } from './DomainView.tsx';
import { EventsView, type EventsViewProps } from './EventsView.tsx';
import { HomeView, type HomeViewProps } from './HomeView.tsx';
import { ImportFileView, type ImportFileViewProps } from './ImportFileView.tsx';
import { ImportReviewView, type ImportReviewViewProps } from './ImportReviewView.tsx';
import { ImportSourceView } from './ImportSourceView.tsx';
import { PeopleView, type PeopleViewProps } from './PeopleView.tsx';
import { PersonView, type PersonViewProps } from './PersonView.tsx';
import { StripeView } from './StripeView.tsx';
import { SizeProvider } from './size.tsx';

/** Render a view with the app's real English words, at a phone's size. */
function show(ui: ReactNode) {
  const translator = createI18n({ catalogs: [{ en, es }], locale: 'en' });
  return render(
    <I18nProvider translator={translator}>
      <SizeProvider size="phone">{ui}</SizeProvider>
    </I18nProvider>,
  );
}

/** Tap the thing with these words. */
const tap = (words: string) => fireEvent.click(screen.getByText(words));
const noop = () => {};

const people: PeopleViewProps = {
  total: '300',
  agreed: '287',
  rows: [
    { id: 'p1', name: 'Priya Nair', tags: 'beta user', consent: 'agreed', consentLabel: 'Agreed' },
    {
      id: 'p2',
      name: 'Tomas Rivera',
      tags: 'beta user',
      consent: 'waiting',
      consentLabel: "Hasn't answered",
    },
  ],
  search: '',
  tag: 'all',
  tags: [{ id: 'all', label: 'Everyone' }],
  onSearch: noop,
  onTag: noop,
  onOpen: noop,
  onImport: noop,
  onConsent: noop,
};

describe('PeopleView', () => {
  it('shows the counts and the people, and opens one', () => {
    const onOpen = vi.fn();
    show(<PeopleView {...people} onOpen={onOpen} />);
    expect(screen.getByText('300 people · 287 agreed to email')).toBeTruthy();
    tap('Priya Nair');
    expect(onOpen).toHaveBeenCalledWith('p1');
  });

  it('brings people in from its one button', () => {
    const onImport = vi.fn();
    show(<PeopleView {...people} onImport={onImport} />);
    tap('Bring in people');
    expect(onImport).toHaveBeenCalledOnce();
  });

  it('says when no one is here yet, and offers the way in', () => {
    const onImport = vi.fn();
    show(<PeopleView {...people} empty onImport={onImport} />);
    expect(screen.getByText('No one is here yet')).toBeTruthy();
    tap('Bring in people');
    expect(onImport).toHaveBeenCalledOnce();
  });

  it('says it is loading, and offers a retry when it did not load', () => {
    const onRetry = vi.fn();
    const first = show(<PeopleView {...people} load="loading" />);
    expect(screen.getByRole('progressbar', { name: 'One moment' })).toBeTruthy();
    first.unmount();
    show(<PeopleView {...people} load="error" onRetry={onRetry} />);
    tap('Try again');
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it('says when it is offline', () => {
    show(<PeopleView {...people} offline />);
    expect(screen.getByText("You're offline")).toBeTruthy();
  });
});

const person: PersonViewProps = {
  name: 'Priya Nair',
  email: 'priya.nair@example.com',
  tags: ['beta user'],
  origin: 'Brought in from beta-users.csv',
  zone: 'America/Los_Angeles',
  zoneFrom: 'From your file',
  consent: [
    { channel: 'Email', consent: 'agreed', consentLabel: 'Agreed', source: 'Signup form, Oct 3' },
  ],
  mergeWith: 'P. Nair, pnair@example.net',
  onBack: noop,
  onMerge: noop,
  onUndoMerge: noop,
};

describe('PersonView', () => {
  it('shows the person, where they came from and their consent', () => {
    show(<PersonView {...person} />);
    expect(screen.getByText('priya.nair@example.com')).toBeTruthy();
    expect(screen.getByText('Brought in from beta-users.csv')).toBeTruthy();
    expect(screen.getByText('Agreed')).toBeTruthy();
  });

  it('merges a suggested duplicate, and can undo it', () => {
    const onMerge = vi.fn();
    const onUndoMerge = vi.fn();
    const first = show(<PersonView {...person} onMerge={onMerge} />);
    tap('Merge them');
    expect(onMerge).toHaveBeenCalledOnce();
    first.unmount();
    show(<PersonView {...person} merged onUndoMerge={onUndoMerge} />);
    tap('Undo');
    expect(onUndoMerge).toHaveBeenCalledOnce();
  });
});

const consent: ConsentViewProps = {
  groups: [
    {
      channel: 'Email',
      counts: [
        { label: 'Agreed', count: '287' },
        { label: "Hasn't answered", count: '13' },
      ],
    },
  ],
  waiting: 13,
  ask: {
    draft: 'Do you still want to hear from us?',
    people: "13 people who haven't answered",
    time: 'Now',
    cost: '$0.01',
    button: 'Ask 13 people',
  },
  onBack: noop,
  onAsk: noop,
  onDomain: noop,
};

describe('ConsentView', () => {
  it('asks the people who have not answered, once her domain is ready', () => {
    const onAsk = vi.fn();
    show(<ConsentView {...consent} domainReady onAsk={onAsk} />);
    expect(screen.getByText('287')).toBeTruthy();
    tap('Ask 13 people');
    expect(onAsk).toHaveBeenCalledOnce();
  });

  it('sends her to connect her address first when it is not ready', () => {
    const onDomain = vi.fn();
    show(<ConsentView {...consent} onDomain={onDomain} />);
    tap('Connect it');
    expect(onDomain).toHaveBeenCalledOnce();
  });

  it('says they were asked', () => {
    show(<ConsentView {...consent} domainReady asked />);
    expect(screen.getByText('We asked them')).toBeTruthy();
  });
});

describe('ImportSourceView', () => {
  it('offers the three ways in', () => {
    const onSource = vi.fn();
    show(<ImportSourceView onClose={noop} onSource={onSource} />);
    tap('A spreadsheet');
    tap('Stripe');
    tap("Your product's events");
    expect(onSource.mock.calls).toEqual([['spreadsheet'], ['stripe'], ['events']]);
  });
});

const file: ImportFileViewProps = {
  columns: [
    {
      header: 'E-mail',
      sample: 'priya.nair@example.com',
      fieldLabel: 'Email',
      matched: true,
      field: 'email',
    },
    {
      header: 'Joined',
      sample: '2026-10-03',
      fieldLabel: 'Not used',
      matched: false,
      field: 'none',
    },
  ],
  fields: [
    { id: 'email', label: 'Email' },
    { id: 'none', label: 'Not used' },
  ],
  onBack: noop,
  onClose: noop,
  onPick: noop,
  onEdit: noop,
  onCloseEdit: noop,
  onMatch: noop,
  onReview: noop,
};

describe('ImportFileView', () => {
  it('asks for a file first', () => {
    const onPick = vi.fn();
    show(<ImportFileView {...file} onPick={onPick} />);
    tap('Choose a file');
    expect(onPick).toHaveBeenCalledOnce();
  });

  it('shows the matched columns, lets her fix one, and goes on', () => {
    const onEdit = vi.fn();
    const onReview = vi.fn();
    show(<ImportFileView {...file} file="beta-users.csv" onEdit={onEdit} onReview={onReview} />);
    tap('Joined');
    expect(onEdit).toHaveBeenCalledWith('Joined');
    tap('Check who comes in');
    expect(onReview).toHaveBeenCalledOnce();
  });

  it('says when it cannot find the emails', () => {
    show(<ImportFileView {...file} file="old-list.xlsx" emailMissing />);
    expect(screen.getByText("We couldn't find the emails")).toBeTruthy();
  });
});

const review: ImportReviewViewProps = {
  source: 'spreadsheet',
  rows: '304',
  people: '300',
  merged: '2',
  unusable: [{ row: 'Row 17', reason: 'No email address' }],
  unusableCount: '1',
  said: '287',
  blank: '13',
  where: '',
  noQuestion: false,
  onBack: noop,
  onClose: noop,
  onAnswer: noop,
  onWhere: noop,
  onImport: noop,
  onPeople: noop,
  onMore: noop,
};

/** The review with its usual props, any of them changed. */
function ReviewWith(over: Partial<ImportReviewViewProps>) {
  return <ImportReviewView {...review} {...over} />;
}

describe('ImportReviewView', () => {
  it('shows what will happen, with the rows it cannot use, and brings them in', () => {
    const onImport = vi.fn();
    const onAnswer = vi.fn();
    show(
      <ImportReviewView
        {...review}
        tag="beta user"
        answer="yes"
        onImport={onImport}
        onAnswer={onAnswer}
      />,
    );
    expect(screen.getByText('Row 17')).toBeTruthy();
    expect(screen.getByText('beta user')).toBeTruthy();
    // Saying yes for them is deliberate, and says what it means.
    expect(screen.getByText(/as your word with today’s date/)).toBeTruthy();
    tap("Not yet: they haven't answered");
    expect(onAnswer).toHaveBeenCalledWith('unsure');
    tap('Bring in 300 people');
    expect(onImport).toHaveBeenCalledOnce();
  });

  it('never defaults to yes: the blanks come in as not agreed, and she can bring them in', () => {
    const onImport = vi.fn();
    show(<ReviewWith onImport={onImport} />);
    expect(screen.getByText('300 people are ready to come in')).toBeTruthy();
    expect(screen.getByText('287 said yes to email in your file.')).toBeTruthy();
    expect(
      screen.getByText('13 people left it blank. Did they agree to hear from you by email?'),
    ).toBeTruthy();
    expect(
      screen.getByText('Kept, not emailed until they agree. You can ask them from People.'),
    ).toBeTruthy();
    tap('Bring in 300 people');
    expect(onImport).toHaveBeenCalledOnce();
  });

  it('asks about everyone when the file has no such column', () => {
    show(<ReviewWith said={undefined} blank="300" />);
    expect(screen.getByText('Did these people agree to hear from you by email?')).toBeTruthy();
  });

  it('says they are in, and offers to see them or bring in more', () => {
    const onPeople = vi.fn();
    const onMore = vi.fn();
    show(
      <ImportReviewView
        {...review}
        done
        agreedAfter="287"
        waitingAfter="13"
        onPeople={onPeople}
        onMore={onMore}
      />,
    );
    expect(screen.getByText('300 people are in')).toBeTruthy();
    tap('See your people');
    tap('Bring in more');
    expect(onPeople).toHaveBeenCalledOnce();
    expect(onMore).toHaveBeenCalledOnce();
  });
});

describe('StripeView', () => {
  it('connects, then goes on to the review', () => {
    const onConnect = vi.fn();
    const onReview = vi.fn();
    const first = show(
      <StripeView
        connected={false}
        customers="48"
        onBack={noop}
        onClose={noop}
        onConnect={onConnect}
        onReview={onReview}
      />,
    );
    tap('Connect Stripe');
    expect(onConnect).toHaveBeenCalledOnce();
    first.unmount();
    show(
      <StripeView
        connected
        customers="48"
        onBack={noop}
        onClose={noop}
        onConnect={onConnect}
        onReview={onReview}
      />,
    );
    expect(screen.getByText('48')).toBeTruthy();
    tap('Check who comes in');
    expect(onReview).toHaveBeenCalledOnce();
  });
});

const events: EventsViewProps = {
  hasSource: true,
  source: 'Lumen Notes app',
  keyText: 'Ends 3f9a · made Nov 14',
  ingest: 'https://api.reach.example/v1/ext/contacts/events',
  events: [{ id: 'e1', name: 'signed up', detail: 'Wen Zhao · agreed', time: 'Nov 14, 5:05 AM' }],
  onBack: noop,
  onClose: noop,
  onCreate: noop,
  onTest: noop,
};

describe('EventsView', () => {
  it('creates a key when there is none', () => {
    const onCreate = vi.fn();
    show(<EventsView {...events} hasSource={false} events={[]} onCreate={onCreate} />);
    tap('Create a key');
    expect(onCreate).toHaveBeenCalledOnce();
  });

  it('shows the key and the last events, and sends a test event', () => {
    const onTest = vi.fn();
    show(<EventsView {...events} onTest={onTest} />);
    expect(screen.getByText('Ends 3f9a · made Nov 14')).toBeTruthy();
    expect(screen.getByText('signed up')).toBeTruthy();
    expect(screen.getByText('Wen Zhao · agreed')).toBeTruthy();
    tap('Send a test event');
    expect(onTest).toHaveBeenCalledOnce();
  });

  it('says where to send them and copies the address, and copies a new key once', () => {
    const onCopy = vi.fn();
    const first = show(<EventsView {...events} onCopy={onCopy} />);
    fireEvent.click(screen.getByRole('button', { name: 'Copy the address' }));
    expect(onCopy).toHaveBeenCalledWith('https://api.reach.example/v1/ext/contacts/events');
    first.unmount();
    show(<EventsView {...events} newKey="rn_test_sample_key_3f9a" onCopy={onCopy} />);
    expect(screen.getByText('Copy it now: we show it only once.')).toBeTruthy();
    expect(screen.queryByText('Make a new key')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Copy the key' }));
    expect(onCopy).toHaveBeenCalledWith('rn_test_sample_key_3f9a');
  });

  it('makes a new key only after the sheet says the old one stops', () => {
    const onNewKey = vi.fn();
    show(<EventsView {...events} onNewKey={onNewKey} />);
    tap('Make a new key');
    expect(screen.getByText(/stops working at once/)).toBeTruthy();
    tap('Keep this key');
    expect(onNewKey).not.toHaveBeenCalled();
    const open = screen.getAllByText('Make a new key')[0];
    if (!open) throw new Error('no way to a new key');
    fireEvent.click(open);
    const buttons = screen.getAllByText('Make a new key');
    const confirm = buttons[buttons.length - 1];
    if (!confirm) throw new Error('no confirm');
    fireEvent.click(confirm);
    expect(onNewKey).toHaveBeenCalledOnce();
  });

  it('says nothing came yet, and offers no new key while offline', () => {
    show(<EventsView {...events} events={[]} offline />);
    expect(screen.getByText('Nothing yet. Send a test and it will show up here.')).toBeTruthy();
    tap('Make a new key');
    expect(screen.queryByText(/stops working at once/)).toBeNull();
  });

  it('goes on to the people list once events have arrived', () => {
    const onPeople = vi.fn();
    const first = show(<EventsView {...events} onPeople={onPeople} />);
    tap('See your people');
    expect(onPeople).toHaveBeenCalledOnce();
    first.unmount();
    show(<EventsView {...events} events={[]} onPeople={onPeople} />);
    expect(screen.queryByText('See your people')).toBeNull();
  });
});

const domain: DomainViewProps = {
  state: 'records',
  name: 'lumennotes.example',
  records: [
    {
      id: 'verify',
      purpose: "Shows it's your domain",
      type: 'TXT',
      name: 'lumennotes.example',
      value: 'reach-verify=7f3a9c21',
    },
  ],
  sender: 'maya@lumennotes.example',
  onClose: noop,
  onName: noop,
  onStart: noop,
  onCheck: noop,
  onSkip: noop,
  onDone: noop,
};

describe('DomainView', () => {
  it('shows the records in plain words and checks them', () => {
    const onCheck = vi.fn();
    show(<DomainView {...domain} onCheck={onCheck} />);
    expect(screen.getByText('reach-verify=7f3a9c21')).toBeTruthy();
    tap('Check them');
    expect(onCheck).toHaveBeenCalledOnce();
  });

  it('asks for the name first, then shows the records', () => {
    const onStart = vi.fn();
    show(<DomainView {...domain} state="none" onStart={onStart} />);
    tap('Show me what to add');
    expect(onStart).toHaveBeenCalledOnce();
  });

  it('lets her skip for now', () => {
    const onSkip = vi.fn();
    show(<DomainView {...domain} onSkip={onSkip} />);
    tap('Remind me tomorrow');
    expect(onSkip).toHaveBeenCalledOnce();
  });

  it('says when it is not seen yet and when one record is wrong', () => {
    const first = show(<DomainView {...domain} state="waiting" />);
    expect(screen.getByText("We haven't seen them yet")).toBeTruthy();
    first.unmount();
    show(<DomainView {...domain} state="wrong" wrongId="verify" />);
    expect(screen.getByText("One record isn't right yet")).toBeTruthy();
    expect(screen.getByText('Not right')).toBeTruthy();
  });

  it('copies a name or a value exactly, with a check and no toast for two seconds', () => {
    vi.useFakeTimers();
    try {
      const onCopy = vi.fn();
      show(<DomainView {...domain} onCopy={onCopy} />);
      fireEvent.click(screen.getByRole('button', { name: 'Copy the value of record 1' }));
      expect(onCopy).toHaveBeenCalledWith('reach-verify=7f3a9c21');
      expect(screen.queryByText('Copied')).toBeNull();
      act(() => vi.advanceTimersByTime(2000));
      fireEvent.click(screen.getByRole('button', { name: 'Copy the value of record 1' }));
      expect(onCopy).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it('shares the records as plain text for whoever runs her domain', () => {
    const onShare = vi.fn();
    show(<DomainView {...domain} onShare={onShare} />);
    tap('Send these to someone');
    const text = onShare.mock.calls[0]?.[0] as string;
    expect(text).toContain('reach-verify=7f3a9c21');
    expect(text).toContain('Copy each one exactly.');
  });

  it('tells her what to type when her provider adds the domain itself', () => {
    const sign = {
      id: 'sign',
      purpose: 'Signs your emails as yours',
      type: 'CNAME',
      name: 'reach1._signing.lumennotes.example',
      value: 'reach1.signing.reach.example',
    };
    show(<DomainView {...domain} records={[sign]} state="wrong" wrongId="sign" />);
    expect(
      screen.getByText(
        'Some providers add your domain for you. If yours does, enter only the first part of the name (reach1._signing).',
      ),
    ).toBeTruthy();
  });

  it('says it is ready and closes back on More', () => {
    const onDone = vi.fn();
    show(<DomainView {...domain} state="ready" onDone={onDone} />);
    expect(screen.getByText('Mail now goes from maya@lumennotes.example.')).toBeTruthy();
    tap('Done');
    expect(onDone).toHaveBeenCalledOnce();
  });
});

const home: HomeViewProps = {
  name: 'Maya',
  today: 'Wednesday, November 18',
  balance: '$1.98',
  siteRead: true,
  emailSent: true,
  peopleCount: 300,
  domain: 'none',
  next: 'domain',
  onBalance: noop,
  onNext: noop,
  onPeople: noop,
};

describe('HomeView', () => {
  it('greets by first name, lists what is done and offers the next step', () => {
    const onNext = vi.fn();
    show(<HomeView {...home} onNext={onNext} />);
    expect(screen.getByText('Hello, Maya')).toBeTruthy();
    expect(screen.getByText(/300 people in/)).toBeTruthy();
    expect(screen.getByText('Next: connect your own address')).toBeTruthy();
    tap('Connect your address');
    expect(onNext).toHaveBeenCalledOnce();
  });

  it('opens your people', () => {
    const onPeople = vi.fn();
    show(<HomeView {...home} onPeople={onPeople} />);
    tap('See your people');
    expect(onPeople).toHaveBeenCalledOnce();
  });
});
