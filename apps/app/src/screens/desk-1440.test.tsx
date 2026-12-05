// The desk at 1440 (C-145): the person beside a thread goes on to Recent and Agreed to, as their
// page says them; the Inbox's folders come before its addresses; a detail pane keeps the reading
// width while a list runs edge to edge.
import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { fireEvent, render, renderHook, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { READING } from '../../../../design/components/ListDetail.tsx';
import en from '../i18n/en.ts';
import es from '../i18n/es.json' with { type: 'json' };
import { InboxPersonPane } from './InboxPersonPane.tsx';
import { useInboxGroups } from './inbox-rail.ts';
import type { InboxPlace, ThreadPerson } from './inbox-types.ts';
import { PaneBody } from './PeopleSection.tsx';
import { SizeProvider } from './size.tsx';

const translator = () => createI18n({ catalogs: [{ en, es }], locale: 'en' });

function show(ui: ReactNode) {
  return render(
    <I18nProvider translator={translator()}>
      <SizeProvider size="desktop">{ui}</SizeProvider>
    </I18nProvider>,
  );
}

const priya: ThreadPerson = {
  name: 'Priya Nair',
  first: 'Priya',
  hue: 280,
  kind: 'Investor',
  org: 'Harbor Lane Capital',
  email: 'priya.nair@example.com',
  since: 'Oct 2',
  conversations: '6',
  consent: 'Agreed',
};

describe('the person beside a thread (C-145)', () => {
  it('goes on from About to Recent, each row opening its conversation, and See all to their page', () => {
    const onOpen = vi.fn();
    const onMore = vi.fn();
    show(
      <InboxPersonPane
        person={{
          ...priya,
          recent: {
            rows: [
              { id: 'c1', words: 'Re: Lumen Notes, November update', when: '8:02 AM' },
              { id: 'c2', words: 'Great to meet you at demo day', when: 'Oct 2' },
              {
                id: 's1',
                words: 'Reset your password',
                when: 'Nov 18',
                product: { template: 'Password reset' },
              },
            ],
            more: 'See all 6',
            onOpen,
            onMore,
          },
        }}
        onNote={() => {}}
      />,
    );
    expect(screen.getByText('About')).toBeTruthy();
    expect(screen.getByText('Recent')).toBeTruthy();
    expect(screen.getByText('8:02 AM')).toBeTruthy();
    // What her product sent says so beside when, never as a conversation.
    expect(screen.getByText('Nov 18 · from your product')).toBeTruthy();
    fireEvent.click(screen.getByText('Re: Lumen Notes, November update'));
    expect(onOpen).toHaveBeenCalledWith('c1');
    fireEvent.click(screen.getByText('See all 6'));
    expect(onMore).toHaveBeenCalledOnce();
  });

  it('says what they agreed to, each with where and when, and the stop alone', () => {
    const { unmount } = show(
      <InboxPersonPane
        person={{
          ...priya,
          agreed: [
            {
              key: 'updates',
              state: 'agreed',
              label: 'Product updates',
              source: 'Your import · Nov 15',
            },
          ],
        }}
        onNote={() => {}}
      />,
    );
    expect(screen.getByText('Agreed to')).toBeTruthy();
    expect(screen.getByText('Product updates')).toBeTruthy();
    expect(screen.getByText('Your import · Nov 15')).toBeTruthy();
    unmount();
    show(
      <InboxPersonPane
        person={{
          ...priya,
          agreed: [{ key: 'stop', state: 'stopped', label: 'Asked us to stop' }],
        }}
        onNote={() => {}}
      />,
    );
    expect(screen.getByText('Asked us to stop')).toBeTruthy();
  });

  it('shows neither part before they wrote or answered, and no See all without more', () => {
    show(
      <InboxPersonPane person={{ ...priya, recent: { rows: [] }, agreed: [] }} onNote={() => {}} />,
    );
    expect(screen.queryByText('Recent')).toBeNull();
    expect(screen.queryByText('Agreed to')).toBeNull();
    expect(screen.queryByText(/See all/)).toBeNull();
  });
});

describe('the Inbox views column (C-145)', () => {
  it('puts the folders before the addresses, so Sent stays in sight on a laptop', () => {
    const places: InboxPlace[] = [
      { key: 'for-me', group: 'views' },
      { key: 'maya', group: 'addresses', address: 'maya@' },
      { key: 'hello', group: 'addresses', address: 'hello@' },
      { key: 'sent', group: 'folders' },
      { key: 'spam', group: 'folders' },
    ];
    const { result } = renderHook(() => useInboxGroups(places), {
      wrapper: ({ children }) => <I18nProvider translator={translator()}>{children}</I18nProvider>,
    });
    expect(result.current.map((g) => g.key)).toEqual(['views', 'folders', 'addresses']);
    expect(result.current[1]?.items.map((i) => i.key)).toEqual(['sent', 'spam']);
  });
});

describe('a detail pane on a computer (C-145)', () => {
  /** The width the words run to, read from the element that holds them. */
  const capOf = (text: string) => {
    let el: HTMLElement | null = screen.getByText(text);
    while (el && !el.style.maxWidth) el = el.parentElement;
    return el?.style.maxWidth ?? '';
  };

  it('keeps its head and words to the reading width; a list runs the pane edge to edge', () => {
    const { unmount } = show(
      <PaneBody padded head={<span>Welcome new people</span>}>
        <span>On</span>
      </PaneBody>,
    );
    // The reading width and the pane's 24 px padding on each side.
    expect(capOf('On')).toBe(`${READING + 48}px`);
    expect(capOf('Welcome new people')).toBe(`${READING + 48}px`);
    unmount();
    show(
      <PaneBody head={<span>Flows</span>}>
        <span>Receipt for every paid order</span>
      </PaneBody>,
    );
    expect(capOf('Receipt for every paid order')).toBe('');
    expect(capOf('Flows')).toBe('');
  });
});
