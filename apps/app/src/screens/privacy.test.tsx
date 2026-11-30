import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import en from '../i18n/en.ts';
import es from '../i18n/es.json' with { type: 'json' };
import { MoreView } from './MoreView.tsx';
import { PrivacyFindView } from './PrivacyFindView.tsx';
import { PrivacyPersonView, type PrivacyPersonViewProps } from './PrivacyPersonView.tsx';
import { PrivacyView, type PrivacyViewProps } from './PrivacyView.tsx';
import type { CopyState, Holds, RequestRow } from './privacy-types.ts';
import {
  ShellPrivacyFindView,
  ShellPrivacyPersonView,
  ShellPrivacyView,
} from './shell-privacy-views.tsx';
import { SizeProvider } from './size.tsx';

function show(ui: ReactNode, locale: 'en' | 'es' = 'en') {
  const translator = createI18n({ catalogs: [{ en, es }], locale });
  return render(
    <I18nProvider translator={translator}>
      <SizeProvider size="phone">{ui}</SizeProvider>
    </I18nProvider>,
  );
}

const noop = () => {};
const tap = (words: string | RegExp) => fireEvent.click(screen.getByText(words));
const NY = 'America/New_York';
const NOW = '2026-11-19T15:00:00Z';
const RUNS = '2026-11-26T15:00:00Z';
const maya = { name: 'Maya Torres', first: 'Maya' };

const hub: PrivacyViewProps = {
  everything: { people: 300, conversations: 14, copy: { status: 'none' } },
  email: 'maya@example.com',
  requests: [],
  owner: 'Maya',
  timeZone: NY,
  now: NOW,
  onBack: noop,
  onCopy: noop,
  onDownload: noop,
  onSignIn: noop,
  onFind: noop,
  onOpen: noop,
  onCloseProof: noop,
};

const withCopy = (copy: CopyState): PrivacyViewProps => ({
  ...hub,
  everything: { ...hub.everything, copy },
});

const holds: Holds = {
  addresses: 1,
  tags: 1,
  origin: 1,
  consent: 0,
  conversations: 1,
  messages: 2,
  notes: 0,
  sends: 1,
  memories: 2,
  ai: 0,
  suggestions: 1,
};

const lena: PrivacyPersonViewProps = {
  person: {
    name: 'Lena Haugen',
    first: 'Lena',
    email: 'lena.haugen@example.com',
    kind: 'New',
    tags: ['beta user'],
  },
  holds,
  forget: { state: 'none', until: RUNS, copies: 0 },
  holdDays: 7,
  backupDays: 30,
  owner: 'Maya',
  timeZone: NY,
  now: NOW,
  onBack: noop,
  onSignIn: noop,
  onForget: noop,
  onConfirm: noop,
  onCancel: noop,
  onKeep: noop,
};

const asking = (more: Partial<PrivacyPersonViewProps['forget']> = {}) => ({
  ...lena.forget,
  state: 'asking' as const,
  ...more,
});

describe('Privacy (C-042): the workspace’s copy', () => {
  it('says what a copy holds today, makes one, and finds the person', () => {
    const onCopy = vi.fn();
    const onFind = vi.fn();
    show(<PrivacyView {...hub} onCopy={onCopy} onFind={onFind} />);
    expect(screen.getByText(/Today: 300 people and 14 conversations/)).toBeTruthy();
    tap('Make a copy');
    expect(onCopy).toHaveBeenCalled();
    tap('Find the person');
    expect(onFind).toHaveBeenCalled();
    expect(
      screen.getByText(/A forget keeps a code of each address, so they’re never messaged again/),
    ).toBeTruthy();
    expect(screen.getByText(/Nothing yet/)).toBeTruthy();
    // Nothing on Privacy says "everything", and nothing says the law asks for the code.
    expect(screen.queryByText(/[Ee]verything/)).toBeNull();
    expect(screen.queryByText(/law asks/)).toBeNull();
  });

  it('says when a ready copy ends and was made, its size, and only the Owner downloads it', () => {
    const onDownload = vi.fn();
    const copy = { status: 'ready', madeAt: NOW, expiresAt: RUNS, bytes: 18_400_000 } as const;
    show(<PrivacyView {...withCopy(copy)} onDownload={onDownload} />);
    expect(screen.getByText('Ready until Nov 26')).toBeTruthy();
    expect(screen.getByText('18.4 MB, one ZIP file, made Nov 19')).toBeTruthy();
    tap('Download');
    expect(onDownload).toHaveBeenCalled();
    expect(screen.getByText('Only Maya can download it, as the owner.')).toBeTruthy();
    expect(screen.getByText(/Reach’s staff can also open it from Reach’s console/)).toBeTruthy();
    expect(screen.queryByText(/your team can download/)).toBeNull();
  });

  it('says the year only when it isn’t this one', () => {
    const copy = { status: 'ready', madeAt: NOW, expiresAt: '2027-01-02T15:00:00Z', bytes: 900 };
    show(<PrivacyView {...withCopy(copy as CopyState)} />);
    expect(screen.getByText('Ready until Jan 2, 2027')).toBeTruthy();
    expect(screen.getByText('1 KB, one ZIP file, made Nov 19')).toBeTruthy();
  });

  it('says every day with its year when it doesn’t know today', () => {
    const copy = { status: 'expired', endedAt: RUNS } as const;
    show(<PrivacyView {...withCopy(copy)} now={undefined} />);
    expect(screen.getByText(/The download ended on Nov 26, 2026/)).toBeTruthy();
  });

  it('ends a copy that held someone forgotten, and says so', () => {
    const onCopy = vi.fn();
    const copy = { status: 'expired', endedAt: RUNS, forgot: true } as const;
    show(<PrivacyView {...withCopy(copy)} onCopy={onCopy} />);
    expect(
      screen.getByText(/This copy ended on Nov 26, when someone in it was forgotten/),
    ).toBeTruthy();
    tap('Make a new copy');
    expect(onCopy).toHaveBeenCalled();
  });

  it('says a copy is being made and where we’ll write, with nothing to press', () => {
    show(<PrivacyView {...withCopy({ status: 'waiting' })} />);
    expect(screen.getByText(/we’ll email maya@example.com when it’s ready/)).toBeTruthy();
    expect(screen.queryByText('Make a copy')).toBeNull();
  });

  it('offers to try again after a copy that didn’t finish', () => {
    const onCopy = vi.fn();
    show(<PrivacyView {...withCopy({ status: 'failed' })} onCopy={onCopy} />);
    expect(screen.getByText(/That copy didn’t finish. Nothing changed/)).toBeTruthy();
    tap('Try again');
    expect(onCopy).toHaveBeenCalled();
  });

  it('asks for a new sign-in before a copy', () => {
    const onSignIn = vi.fn();
    show(<PrivacyView {...withCopy({ status: 'sign-in' })} onSignIn={onSignIn} />);
    expect(screen.getByText('Sign in again first, so we know it’s you.')).toBeTruthy();
    tap('Sign in again');
    expect(onSignIn).toHaveBeenCalled();
  });

  it('shows a teammate where things stand, how to pass a request on, and nothing to press', () => {
    const copy = { status: 'ready', madeAt: NOW, expiresAt: RUNS, bytes: 18_400_000 } as const;
    show(<PrivacyView {...withCopy(copy)} onlyLooking />);
    expect(screen.getByText(/Copies and forgetting are Maya’s to do/)).toBeTruthy();
    expect(screen.getByText(/mention Maya in a note on their conversation/)).toBeTruthy();
    expect(screen.queryByText('Download')).toBeNull();
    expect(screen.queryByText('Find the person')).toBeNull();
    expect(screen.getByText('Only Maya can download it, as the owner.')).toBeTruthy();
  });

  it('waits offline: the buttons can’t be pressed', () => {
    const onCopy = vi.fn();
    show(<PrivacyView {...hub} offline onCopy={onCopy} />);
    tap('Make a copy');
    expect(onCopy).not.toHaveBeenCalled();
  });

  it('is in Spanish too', () => {
    show(<PrivacyView {...hub} />, 'es');
    expect(screen.getByText('Hacer una copia')).toBeTruthy();
    expect(screen.getByText('Buscar a la persona')).toBeTruthy();
  });

  it('has its row in More', () => {
    const onPrivacy = vi.fn();
    show(
      <MoreView
        balance="$1.94"
        address="ready"
        business="Lumen Notes"
        onBalance={noop}
        onSettings={noop}
        onPrivacy={onPrivacy}
      />,
    );
    tap('Privacy');
    expect(onPrivacy).toHaveBeenCalled();
  });
});

describe('Privacy (C-042): the requests', () => {
  const row = (r: Partial<RequestRow> & Pick<RequestRow, 'id'>): RequestRow => ({
    what: 'workspace',
    status: 'ready',
    by: maya,
    at: NOW,
    ...r,
  });

  it('says what each is, who on the team asked, and where it stands', () => {
    show(
      <PrivacyView
        {...hub}
        requests={[
          row({ id: 'a', status: 'waiting' }),
          row({ id: 'b', status: 'expired' }),
          row({ id: 'c', what: 'copy', name: 'Lena Haugen', status: 'failed' }),
          row({ id: 'd', what: 'copy', status: 'expired' }),
          row({ id: 'e', what: 'forget', name: 'Lena Haugen', status: 'waiting', holdUntil: RUNS }),
          row({ id: 'f', what: 'forget', name: 'Omar Haddad', status: 'cancelled' }),
          row({ id: 'g', what: 'forget', name: 'Priya Nair', status: 'failed' }),
          row({ id: 'h', what: 'forget', status: 'waiting' }),
        ]}
      />,
    );
    expect(screen.getByText('Making it')).toBeTruthy();
    expect(screen.getAllByText('Ended').length).toBe(2);
    expect(screen.getByText('Lena Haugen’s copy')).toBeTruthy();
    expect(screen.getByText('Didn’t finish')).toBeTruthy();
    expect(screen.getByText('A copy for someone since forgotten')).toBeTruthy();
    expect(screen.getByText('Forgetting Lena Haugen')).toBeTruthy();
    expect(screen.getByText('On Nov 26')).toBeTruthy();
    expect(screen.getByText('Omar Haddad')).toBeTruthy();
    expect(screen.getByText('Kept')).toBeTruthy();
    expect(screen.getByText('Trying again')).toBeTruthy();
    expect(screen.getByText('On Nov 19')).toBeTruthy();
    expect(screen.getAllByText('Maya · Nov 19').length).toBe(8);
  });

  it('lists a forget that ran with a count and no name, and opens its proof', () => {
    const onOpen = vi.fn();
    show(
      <PrivacyView
        {...hub}
        onOpen={onOpen}
        requests={[
          row({ id: 'r1', what: 'forget', status: 'done', at: RUNS, removed: 11, opens: true }),
        ]}
      />,
    );
    expect(screen.getByText('Someone forgotten')).toBeTruthy();
    tap('Maya · Nov 26 · 11 things removed');
    expect(onOpen).toHaveBeenCalledWith('r1');
  });

  it('lets only the Owner open a request, and says who does it with her face (PEOPLE-09, PEOPLE-10)', () => {
    const onOpen = vi.fn();
    show(
      <PrivacyView
        {...hub}
        onlyLooking
        ownerFace={{ name: 'Maya Torres' }}
        onOpen={onOpen}
        requests={[
          row({ id: 'r1', what: 'forget', status: 'done', at: RUNS, removed: 11, opens: true }),
        ]}
      />,
    );
    // A person's page is the Owner's read: the row says where things stand, and doesn't press.
    tap('Maya · Nov 26 · 11 things removed');
    expect(onOpen).not.toHaveBeenCalled();
    expect(screen.getByText(/Copies and forgetting are Maya’s to do/)).toBeTruthy();
  });

  it('proves only what it can: what Reach erased, the copy it ended, the code, what it can’t reach', () => {
    const onCloseProof = vi.fn();
    const proof = {
      by: maya,
      asked: NOW,
      done: RUNS,
      holds,
      copies: 1,
      backupsGone: '2026-12-26T15:00:00Z',
    };
    show(<PrivacyView {...hub} proof={proof} onCloseProof={onCloseProof} />);
    expect(
      screen.getByText(/Maya asked for it on Nov 19. On Nov 26, Reach erased these/),
    ).toBeTruthy();
    expect(screen.getByText('Name, 1 address, 1 tag, and where they came from')).toBeTruthy();
    expect(screen.getByText('Copies it ended')).toBeTruthy();
    expect(screen.getByText('1')).toBeTruthy();
    expect(screen.getByText(/a code of each of their addresses/)).toBeTruthy();
    expect(screen.getByText(/It can only match an address it’s given/)).toBeTruthy();
    // No day the backups end (it can't prove one), and no law: what Reach itself keeps.
    expect(
      screen.getByText(/copies downloaded before Nov 26; backups, for up to 30 more days/),
    ).toBeTruthy();
    expect(screen.getByText(/records Reach keeps with no name/)).toBeTruthy();
    expect(screen.queryByText(/Dec 26/)).toBeNull();
    expect(screen.queryByText(/the law/)).toBeNull();
    fireEvent.click(screen.getAllByLabelText('Close').at(-1) as HTMLElement);
    expect(onCloseProof).toHaveBeenCalled();
  });

  it('leaves the copies row out of a proof that ended none', () => {
    const proof = { by: maya, asked: NOW, done: RUNS, holds, copies: 0, backupsGone: RUNS };
    show(<PrivacyView {...hub} proof={proof} />);
    expect(screen.queryByText('Copies it ended')).toBeNull();
  });
});

describe('Privacy (C-042): one person', () => {
  it('leads like a person, then lists all Reach holds, leaving out what is empty', () => {
    show(<PrivacyPersonView {...lena} />);
    expect(screen.getByText('Lena Haugen')).toBeTruthy();
    expect(screen.getByText('New · beta user')).toBeTruthy();
    expect(screen.getByText('lena.haugen@example.com')).toBeTruthy();
    expect(screen.getByText('What Reach holds about Lena')).toBeTruthy();
    expect(screen.getByText('Name, 1 address, 1 tag, and where they came from')).toBeTruthy();
    expect(screen.getByText('1 conversation, 2 messages')).toBeTruthy();
    expect(screen.getByText('2 things')).toBeTruthy();
    expect(screen.getByText('AI suggested')).toBeTruthy();
    expect(screen.getByText('1 suggestion, with its reason')).toBeTruthy();
    expect(screen.queryByText('The team’s notes')).toBeNull();
    expect(screen.queryByText('AI did')).toBeNull();
  });

  it('says a record with nothing but a name as just that', () => {
    const bare = { ...holds, addresses: 0, tags: 0, origin: 0 };
    show(<PrivacyPersonView {...lena} holds={bare} person={{ name: 'Ilse', first: 'Ilse' }} />);
    expect(screen.getByText('Name')).toBeTruthy();
  });

  it('offers no copy of one person, as the build can make none yet (PEOPLE-21)', () => {
    show(<PrivacyPersonView {...lena} />);
    expect(screen.queryByText('Their copy')).toBeNull();
    expect(screen.queryByText('Make a copy')).toBeNull();
  });

  it('says what a forget erases, when, and the code of each address that stays', () => {
    const onForget = vi.fn();
    show(<PrivacyPersonView {...lena} onForget={onForget} />);
    expect(screen.getByText(/What’s above is erased from Reach 7 days after you ask/)).toBeTruthy();
    expect(screen.getByText(/A code of each of their addresses stays/)).toBeTruthy();
    tap('Forget Lena');
    expect(onForget).toHaveBeenCalled();
  });

  it('asks first in about six lines: the day, what stops now, what it can’t reach', () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    show(
      <PrivacyPersonView {...lena} forget={asking()} onConfirm={onConfirm} onCancel={onCancel} />,
    );
    expect(screen.getByText('Forget Lena Haugen?')).toBeTruthy();
    expect(screen.getByText('Lena is erased from Reach on Nov 26.')).toBeTruthy();
    expect(screen.getByText(/Updates and flows stop now, and Lena leaves People/)).toBeTruthy();
    expect(
      screen.getByText(/can’t reach copies already downloaded, backups, for up to 30 more days/),
    ).toBeTruthy();
    expect(
      screen.getByText(/records Reach keeps with no name, such as what was sent/),
    ).toBeTruthy();
    expect(screen.queryByText(/[Ee]verything/)).toBeNull();
    fireEvent.click(screen.getAllByText('Forget Lena').at(-1) as HTMLElement);
    expect(onConfirm).toHaveBeenCalled();
    tap('Not now');
    expect(onCancel).toHaveBeenCalled();
  });

  it('says a ready copy that holds them ends with the forget', () => {
    show(<PrivacyPersonView {...lena} forget={asking({ copies: 1 })} />);
    expect(
      screen.getByText('Lena is erased from Reach on Nov 26, and any copy still ready ends.'),
    ).toBeTruthy();
  });

  it('says a forget that didn’t go through forgot nothing', () => {
    show(<PrivacyPersonView {...lena} forget={asking({ failed: true })} />);
    expect(screen.getByText(/That didn’t go through. Nothing was forgotten/)).toBeTruthy();
  });

  it('with an old sign-in, signs in again, then forgets', () => {
    const onSignIn = vi.fn();
    const onConfirm = vi.fn();
    show(
      <PrivacyPersonView
        {...lena}
        forget={asking({ signIn: true })}
        onSignIn={onSignIn}
        onConfirm={onConfirm}
      />,
    );
    expect(screen.getByText('Sign in again first, so we know it’s you.')).toBeTruthy();
    tap('Sign in, then forget');
    expect(onSignIn).toHaveBeenCalled();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('in the hold, says one thing: updates and flows stopped, a reply still reaches them', () => {
    const onKeep = vi.fn();
    show(
      <PrivacyPersonView {...lena} forget={{ ...lena.forget, state: 'hold' }} onKeep={onKeep} />,
    );
    expect(
      screen.getByText(/updates and flows have stopped. Erased from Reach on Nov 26/),
    ).toBeTruthy();
    expect(
      screen.getByText(/A reply in their conversation still reaches Lena until then/),
    ).toBeTruthy();
    expect(screen.queryByText(/gets nothing/)).toBeNull();
    tap('Keep Lena');
    expect(onKeep).toHaveBeenCalled();
    expect(screen.queryByText('Their copy')).toBeNull();
  });

  it('shows a teammate what Reach holds and who forgets, with nothing to press', () => {
    show(<PrivacyPersonView {...lena} forget={{ ...lena.forget, state: 'hold' }} onlyLooking />);
    expect(screen.getByText(/Copies and forgetting are Maya’s to do/)).toBeTruthy();
    expect(screen.queryByText('Keep Lena')).toBeNull();
    expect(screen.queryByText('Forget Lena')).toBeNull();
  });

  it('waits offline: forgetting can’t be pressed', () => {
    const onForget = vi.fn();
    show(<PrivacyPersonView {...lena} offline onForget={onForget} />);
    tap('Forget Lena');
    expect(onForget).not.toHaveBeenCalled();
  });
});

describe('Privacy (C-042): finding the person', () => {
  const find = { query: 'Lena', people: [], onBack: noop, onQuery: noop, onPick: noop };

  it('finds them by name or address, and opens them', () => {
    const onPick = vi.fn();
    const onQuery = vi.fn();
    const person = { id: 'p1', name: 'Lena Haugen', email: 'lena.haugen@example.com' };
    show(<PrivacyFindView {...find} people={[person]} onPick={onPick} onQuery={onQuery} />);
    expect(screen.getAllByText('Find the person').length).toBeGreaterThan(0);
    fireEvent.change(screen.getByDisplayValue('Lena'), { target: { value: 'Lena H' } });
    expect(onQuery).toHaveBeenCalledWith('Lena H');
    tap('Lena Haugen');
    expect(onPick).toHaveBeenCalledWith('p1');
  });

  it('shows nobody, and says nothing, before she types', () => {
    const person = { id: 'p2', name: 'Tom Price', phone: '+1 212 555 0100' };
    show(<PrivacyFindView {...find} query=" " people={[person]} />);
    expect(screen.queryByText('Tom Price')).toBeNull();
    expect(screen.queryByText(/Nobody by that name/)).toBeNull();
  });

  it('finds nobody already forgotten', () => {
    show(<PrivacyFindView {...find} query="Ilse" />);
    expect(screen.getByText(/Someone already forgotten can’t be found/)).toBeTruthy();
  });

  it('lists a phone number for someone without an address', () => {
    const person = { id: 'p2', name: 'Tom Price', phone: '+1 212 555 0100' };
    show(<PrivacyFindView {...find} query="Tom" people={[person, { id: 'p3', name: 'T.' }]} />);
    expect(screen.getByText('+1 212 555 0100')).toBeTruthy();
  });
});

describe('Privacy (C-042): inside the app shell', () => {
  const shell = { balance: '$1.94', onSelect: noop, workspace: { name: 'Lumen Notes' } };

  it('draws each screen inside the shell, under More', () => {
    const { unmount } = show(<ShellPrivacyView {...hub} {...shell} />);
    expect(screen.getAllByText('Privacy').length).toBeGreaterThan(0);
    unmount();
    const find = show(
      <ShellPrivacyFindView
        {...shell}
        query=""
        people={[]}
        onBack={noop}
        onQuery={noop}
        onPick={noop}
      />,
    );
    expect(screen.getAllByText('Find the person').length).toBeGreaterThan(0);
    find.unmount();
    show(<ShellPrivacyPersonView {...lena} {...shell} />);
    expect(screen.getByText('What Reach holds about Lena')).toBeTruthy();
  });
});
