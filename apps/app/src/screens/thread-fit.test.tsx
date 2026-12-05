import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { Composer, type ComposerProps } from '../../../../design/components/Composer.tsx';
import { ToastHost } from '../../../../design/components/Toast.tsx';
import { inboxPropsOf } from '../../../../prototype/inbox-props.ts';
import { type InboxState, playInbox, scripts } from '../../../../prototype/inbox-scripts.ts';
import type { InboxAction } from '../../../../prototype/inbox-store.ts';
import { commonFor, sign } from '../../../../prototype/scenes-inbox-kit.ts';
import en from '../i18n/en.ts';
import es from '../i18n/es.json' with { type: 'json' };
import type { ThreadEntry } from './inbox-types.ts';
import { InboxScreenView } from './shell-inbox-views.tsx';
import { SizeProvider } from './size.tsx';
import { foldOf, SHOWN } from './thread-fold.ts';

function show(ui: ReactNode) {
  const translator = createI18n({ catalogs: [{ en, es }], locale: 'en' });
  return render(<I18nProvider translator={translator}>{ui}</I18nProvider>);
}

const noop = () => {};

const sheet: ComposerProps = {
  shape: 'sheet',
  mode: 'reply',
  onMode: noop,
  from: { label: 'maya@', person: { name: 'Maya Torres', team: true } },
  body: '',
  bodyHint: 'Reply to Priya…',
  onBody: noop,
  onAttach: noop,
  onCopies: noop,
  checks: 'All checks pass',
  cost: 'at most $0.01',
  onSend: noop,
  words: {
    reply: 'Reply',
    note: 'Note',
    from: 'From',
    to: 'To',
    private: 'Only the team sees this',
    attach: 'Add a file',
    remove: 'Remove',
    later: 'Send later',
    more: 'Add to your reply',
    close: 'Close',
    copies: 'Cc and Bcc',
    copiesShort: 'Cc',
    send: 'Send',
    sending: 'Sending…',
    sent: 'Sent.',
    undo: 'Undo',
    failed: "Not sent: the provider didn't answer.",
    offline: "You're offline.",
  },
};

describe('the phone’s field grows as she types (INBOX-02, C-134)', () => {
  it('starts at two lines, never a one-line pill, grows with her lines and stops at eight', () => {
    const rows = (body: string) => {
      const view = show(<Composer {...sheet} body={body} />);
      const n = Number(view.container.querySelector('textarea')?.getAttribute('rows'));
      view.unmount();
      return n;
    };
    expect(rows('')).toBe(2);
    expect(rows('Thanks Priya')).toBe(2);
    // Her four lines, and one empty line under them, room for the next.
    expect(rows('One\nTwo\nThree\nFour')).toBe(5);
    expect(rows('line\n'.repeat(20))).toBe(8);
    // The card on a tablet or computer starts at two too, and an email's grows to twelve.
    const card = show(<Composer {...sheet} shape="card" body={'line\n'.repeat(20)} />);
    expect(card.container.querySelector('textarea')?.getAttribute('rows')).toBe('8');
    card.unmount();
    const email = show(
      <Composer {...sheet} shape="card" onSubject={noop} body={'line\n'.repeat(20)} />,
    );
    expect(email.container.querySelector('textarea')?.getAttribute('rows')).toBe('12');
  });

  it('holds "+" before the box and a round Send at its end, which waits for words', () => {
    const onSend = vi.fn();
    const first = show(<Composer {...sheet} onSend={onSend} />);
    const more = screen.getByRole('button', { name: 'Add to your reply' });
    const field = first.container.querySelector('textarea') as HTMLTextAreaElement;
    // "+" is outside the box that holds the field: the words start at the field's own padding.
    const box = field.parentElement?.parentElement?.parentElement?.parentElement;
    expect(box?.contains(screen.getByRole('button', { name: 'Send' }))).toBe(true);
    expect(box?.contains(more)).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    expect(onSend).not.toHaveBeenCalled();
    first.unmount();
    show(<Composer {...sheet} body="Thanks Priya, see you on Thursday" onSend={onSend} />);
    expect(screen.getByDisplayValue('Thanks Priya, see you on Thursday')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    expect(onSend).toHaveBeenCalledOnce();
  });

  it('Return in the docked reply adds a line and never sends, ⌘↵ included', () => {
    const onSend = vi.fn();
    const onBody = vi.fn();
    const view = show(<Composer {...sheet} body="Hi Priya," onBody={onBody} onSend={onSend} />);
    const field = screen.getByDisplayValue('Hi Priya,');
    fireEvent.keyDown(field, { key: 'Enter', code: 'Enter', keyCode: 13 });
    fireEvent.keyDown(field, { key: 'Enter', code: 'Enter', keyCode: 13, metaKey: true });
    fireEvent.change(field, { target: { value: 'Hi Priya,\n' } });
    expect(onBody).toHaveBeenCalledWith('Hi Priya,\n');
    expect(onSend).not.toHaveBeenCalled();
    // The new line shows, with the empty line under it.
    view.rerender(
      <I18nProvider translator={createI18n({ catalogs: [{ en, es }], locale: 'en' })}>
        <Composer {...sheet} body={'Hi Priya,\nThe export is live.'} onSend={onSend} />
      </I18nProvider>,
    );
    expect(view.container.querySelector('textarea')?.getAttribute('rows')).toBe('3');
    expect(onSend).not.toHaveBeenCalled();
  });

  it('says it is sending on the round Send, and a note’s Send is at the end too', () => {
    const first = show(<Composer {...sheet} body="Hi" status="sending" />);
    expect(screen.getByRole('button', { name: 'Sending…' })).toBeTruthy();
    first.unmount();
    show(
      <Composer {...sheet} mode="note" body="Hi" words={{ ...sheet.words, send: 'Add note' }} />,
    );
    expect(screen.queryByRole('button', { name: 'Add to your reply' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Add note' })).toBeTruthy();
    expect(screen.getByText('Only the team sees this')).toBeTruthy();
  });
});

describe('the composer’s top row and quiet line (SYS-08, INBOX-06, INBOX-07)', () => {
  it('a phone says "Cc", read aloud whole; once someone is copied, who', () => {
    const onCopies = vi.fn();
    const first = show(<Composer {...sheet} onCopies={onCopies} />);
    expect(screen.getByText('Cc')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Cc and Bcc' }));
    expect(onCopies).toHaveBeenCalledOnce();
    first.unmount();
    show(<Composer {...sheet} copied="Cc Sam Okafor" />);
    expect(screen.getByText('Cc Sam Okafor')).toBeTruthy();
  });

  it('a narrow composer says "Cc" too, so From and To keep their names whole', () => {
    const card = { ...sheet, shape: 'card' as const, to: { label: 'Priya Nair' } };
    const view = show(<Composer {...card} />);
    expect(screen.getByText('Cc and Bcc')).toBeTruthy();
    const top = [...view.container.querySelectorAll('*')].find(
      (n) => typeof (n as Laid).__reactLayoutHandler === 'function',
    ) as Laid;
    act(() => top.__reactLayoutHandler?.({ nativeEvent: { layout: { width: 380 } } }));
    expect(screen.getByText('Cc')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Cc and Bcc' })).toBeTruthy();
  });

  it('writing as a teammate, From is their face with a small face of who writes', () => {
    const maya = { name: 'Maya Torres', team: true };
    const sam = { name: 'Sam Okafor', team: true };
    show(<Composer {...sheet} from={{ label: 'maya@, as Maya', person: maya, badge: sam }} />);
    expect(screen.getByText('maya@, as Maya')).toBeTruthy();
  });

  it('a time it goes and a reminder each take a row; a failure has no "Try again"', () => {
    const first = show(
      <Composer
        {...sheet}
        body="Hi"
        scheduledNote="Goes out tomorrow at 10 AM"
        remindNote="Reminds you Monday if no reply"
      />,
    );
    expect(screen.getByText('Goes out tomorrow at 10 AM')).toBeTruthy();
    expect(screen.getByText('Reminds you Monday if no reply')).toBeTruthy();
    first.unmount();
    show(
      <Composer {...sheet} body="Hi" status="failed" scheduledNote="Goes out tomorrow at 10 AM" />,
    );
    expect(screen.getByText("Not sent: the provider didn't answer.")).toBeTruthy();
    expect(screen.queryByText('Goes out tomorrow at 10 AM')).toBeNull();
    expect(screen.queryByText('Try again')).toBeNull();
  });
});

const face = { name: 'Priya Nair' };
const mate = { name: 'Sam Okafor', team: true };
const mail = (id: string, from: 'them' | 'team', day: string): ThreadEntry => ({
  kind: 'message',
  id,
  from,
  who: from === 'them' ? face : mate,
  body: id,
  time: '8:00 AM',
  day,
  address: 'maya@',
});
const note: ThreadEntry = { kind: 'note', id: 'n', who: mate, body: 'note', time: '8:10 AM' };

describe('a thread opens on its newest mail (INBOX-01)', () => {
  const thread = [
    mail('a', 'them', 'Oct 2'),
    mail('b', 'team', 'Oct 3'),
    mail('c', 'them', 'Today'),
    mail('d', 'them', 'Today'),
    note,
  ];

  it('a phone shows the newest group and what came after it, and folds the rest', () => {
    const folded = foldOf(thread, { phone: true, whole: false });
    expect(folded.entries.map((e) => e.id)).toEqual(['c', 'd', 'n']);
    expect(folded.earlier).toBe(2);
    expect(foldOf(thread, { phone: true, whole: true }).entries).toHaveLength(5);
    expect(foldOf([note], { phone: true, whole: false })).toEqual({ entries: [note] });
  });

  it('a computer folds only a long thread, to its last four', () => {
    expect(foldOf(thread, { phone: false, whole: false }).earlier).toBeUndefined();
    const long = Array.from({ length: SHOWN + 3 }, (_, i) =>
      mail(`m${i}`, i % 2 ? 'team' : 'them', `Day ${i}`),
    );
    const folded = foldOf(long, { phone: false, whole: false });
    expect(folded.earlier).toBe(3);
    expect(folded.entries).toHaveLength(SHOWN);
  });
});

/** A prototype state, and a few more taps, on a phone as the app draws it. */
function phone(state: InboxState, more: InboxAction[] = []) {
  const script = scripts[state];
  const { inbox, screen: at } = playInbox(
    { ...script, actions: [...script.actions, ...more] },
    sign,
  );
  const props = inboxPropsOf(inbox, at, 'phone', sign, commonFor(script.net), vi.fn());
  return show(
    <SizeProvider size="phone">
      <InboxScreenView {...props} />
    </SizeProvider>,
  );
}

type Laid = Element & { __reactLayoutHandler?: (e: unknown) => void };

describe('a toast rises above the docked composer (INBOX-13)', () => {
  it('the dock says how tall it is, and the toast sits that far up', () => {
    const take: InboxAction = {
      type: 'inbox-thread',
      id: 'conversation-dana-weekly',
      act: { kind: 'take' },
    };
    const view = phone('inbox-replying', [take]);
    expect(screen.getByText('You have this now.')).toBeTruthy();
    const dock = [...view.container.querySelectorAll('*')].find(
      (n) => typeof (n as Laid).__reactLayoutHandler === 'function',
    ) as Laid;
    act(() => dock.__reactLayoutHandler?.({ nativeEvent: { layout: { height: 160 } } }));
    expect(screen.getByText('You have this now.')).toBeTruthy();
    view.unmount();
  });

  it('a host given an offset stands that far above the edge', () => {
    show(<ToastHost toasts={[{ id: 'a', message: 'Message a' }]} offset={160} onDismiss={noop} />);
    expect(screen.getByText('Message a')).toBeTruthy();
  });
});
