import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { FilterBar } from '../../../../design/components/FilterBar.tsx';
import { recentFor } from '../../../../prototype/person-recent.ts';
import en from '../i18n/en.ts';
import es from '../i18n/es.json' with { type: 'json' };
import type { Listed, Member } from './inbox-data.ts';
import { rowTime } from './inbox-words.ts';
import { PersonView, type PersonViewProps } from './PersonView.tsx';
import { recentOf } from './person-recent.ts';
import { type Size, SizeProvider } from './size.tsx';

const translator = (locale: 'en' | 'es' = 'en') => createI18n({ catalogs: [{ en, es }], locale });

function show(ui: ReactNode, size: Size = 'phone') {
  return render(
    <I18nProvider translator={translator()}>
      <SizeProvider size={size}>{ui}</SizeProvider>
    </I18nProvider>,
  );
}

const noop = () => {};
const NOW = Date.parse('2026-11-20T13:20:00Z');

const person: PersonViewProps = {
  name: 'Priya Nair',
  email: 'priya.nair@example.com',
  tags: ['beta user'],
  origin: 'Brought in from beta-users.csv',
  zone: 'Pacific Time',
  zoneFrom: 'From your file',
  consent: [],
  onBack: noop,
  onEmail: noop,
  onNote: noop,
  onMerge: noop,
  onUndoMerge: noop,
};

const recent: NonNullable<PersonViewProps['recent']> = {
  count: '2 conversations',
  rows: [
    {
      id: 't1',
      words: 'Maya, great progress on retention.',
      when: 'Nov 20',
      holder: { name: 'Maya Torres', team: true },
    },
    { id: 't2', words: 'Hi Priya, it does: your tags are the last column.', when: 'Nov 19' },
  ],
};

/** One conversation as `conversations` lists it, with only what the page reads. */
const listed = (id: string, at: string, body: string, holder?: string): Listed =>
  ({
    id,
    personId: 'p1',
    holder: holder ? { memberId: holder, since: at } : null,
    last: { body, direction: 'in', at },
    createdAt: at,
  }) as unknown as Listed;

describe('A person, lately (PEOPLE-06)', () => {
  it('shows their newest conversations under Agreed to, each opening in the inbox', () => {
    const onOpen = vi.fn();
    show(<PersonView {...person} since="Talking since October" recent={{ ...recent, onOpen }} />);
    expect(screen.getByText('Recent')).toBeTruthy();
    expect(screen.getByText('2 conversations')).toBeTruthy();
    expect(screen.getByText('Talking since October')).toBeTruthy();
    expect(screen.getByRole('img', { name: 'Maya Torres' })).toBeTruthy();
    fireEvent.click(screen.getByText('Hi Priya, it does: your tags are the last column.'));
    expect(onOpen).toHaveBeenCalledWith('t2');
  });

  it('draws no card before they have written, and says the count beside its head on a desk', () => {
    const none = show(<PersonView {...person} recent={{ rows: [] }} />);
    expect(screen.queryByText('Recent')).toBeNull();
    none.unmount();
    show(<PersonView {...person} recent={recent} />, 'desktop');
    expect(screen.getByText('Recent')).toBeTruthy();
    expect(screen.getByText('2 conversations')).toBeTruthy();
  });

  it('reads the newest three, how many in all, and since when, from their conversations', () => {
    const t = translator().forLocale('en');
    const members: Member[] = [{ id: 'm1', name: 'Maya Torres', first: 'Maya', role: 'owner' }];
    const theirs = [
      listed('a', '2026-11-20T13:02:00Z', 'Maya, great progress.\n\nPriya', 'm1'),
      listed('b', '2026-11-19T16:10:00Z', 'Hi Priya'),
      listed('c', '2026-10-12T10:00:00Z', 'Thanks'),
      listed('d', '2026-10-02T21:30:00Z', 'Hello'),
    ];
    const got = recentOf(t, 'en', theirs, members, NOW);
    expect(got.since).toBe('Talking since October');
    expect(got.recent?.count).toBe('4 conversations');
    expect(got.recent?.rows.map((r) => r.id)).toEqual(['a', 'b', 'c']);
    expect(got.recent?.rows[0]).toEqual({
      id: 'a',
      words: 'Maya, great progress.',
      // Today's at its hour, as the Inbox's row says it (C-144).
      when: rowTime('en', '2026-11-20T13:02:00Z', NOW),
      holder: { name: 'Maya Torres', team: true },
    });
    expect(got.recent?.rows[1]?.when).toBe('Nov 19');
    expect(got.recent?.rows[1]?.holder).toBeUndefined();
    // Another year says its year; nobody written to, nothing at all.
    const old = recentOf(t, 'en', [listed('z', '2025-06-02T10:00:00Z', 'Hi')], members, NOW);
    expect(old.since).toBe('Talking since June 2025');
    expect(recentOf(t, 'en', [], members, NOW)).toEqual({});
    expect(recentOf(translator('es').forLocale('es'), 'es', theirs, members, NOW).since).toBe(
      'En contacto desde octubre',
    );
  });

  it('draws the prototype from the inbox’s own threads, in its words', () => {
    const priya = recentFor('Priya Nair');
    expect(priya.since).toBe('Talking since October');
    expect(priya.recent?.rows.length).toBeGreaterThan(0);
    expect(recentFor('Nobody Here')).toEqual({});
    const t = translator('es').forLocale('es');
    expect(recentFor('Priya Nair', (k, v) => t(k, v), 'es').since).toBe(
      'En contacto desde octubre',
    );
  });
});

describe('A person, offline and after a tap (PEOPLE-22)', () => {
  it('lets Email and Note wait offline', () => {
    const onEmail = vi.fn();
    show(<PersonView {...person} offline onEmail={onEmail} />);
    const email = screen.getByRole('button', { name: /Email/ });
    expect(email.getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(email);
    expect(onEmail).not.toHaveBeenCalled();
  });

  it('says a kind changed and a merge in toasts over the page, each with Undo', () => {
    const onKindUndo = vi.fn();
    const onUndoMerge = vi.fn();
    show(
      <PersonView
        {...person}
        kind={{ id: 'investor', label: 'Investor', options: [], changed: 'Investor' }}
        merged
        mergeEmail="pnair@example.net"
        onKindUndo={onKindUndo}
        onUndoMerge={onUndoMerge}
      />,
    );
    const undos = screen.getAllByText('Undo');
    expect(undos).toHaveLength(2);
    for (const undo of undos) fireEvent.click(undo);
    expect(onKindUndo).toHaveBeenCalledOnce();
    expect(onUndoMerge).toHaveBeenCalledOnce();
  });

  it('says what didn’t go through in a toast that is dismissed, on a desk too', () => {
    const onFailedDismiss = vi.fn();
    show(
      <PersonView {...person} failed="That didn’t save." onFailedDismiss={onFailedDismiss} />,
      'desktop',
    );
    expect(screen.getByText('That didn’t save.')).toBeTruthy();
    fireEvent.click(screen.getByLabelText('Close'));
    expect(onFailedDismiss).toHaveBeenCalledOnce();
  });
});

describe('FilterBar in ink (PEOPLE-18)', () => {
  it('draws a chosen filter solid, the others quiet', () => {
    show(
      <FilterBar
        filters={[
          { id: 'tag', label: 'Tag', options: [{ id: 'beta', label: 'beta' }], value: 'beta' },
          { id: 'topic', label: 'Topic', options: [{ id: 'n', label: 'Newsletter' }] },
        ]}
        openId={null}
        words={{ clear: 'Clear' } as never}
        onOpen={noop}
        onChange={noop}
        onClear={noop}
      />,
    );
    const fill = (words: string) =>
      /background-color:\s*([^;]+)/.exec(
        (screen.getByText(words).parentElement as HTMLElement).getAttribute('style') ?? '',
      )?.[1];
    expect(fill('Tag: beta')).toBeTruthy();
    expect(fill('Tag: beta')).not.toBe(fill('Topic'));
  });
});
