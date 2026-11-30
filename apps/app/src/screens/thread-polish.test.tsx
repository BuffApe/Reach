import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { laidOut, MailUnder } from '../../../../design/components/MailBody.tsx';
import en from '../i18n/en.ts';
import es from '../i18n/es.json' with { type: 'json' };
import type { MailActions, ThreadEntry } from './inbox-types.ts';
import { clockOf } from './inbox-words.ts';
import { MailTools } from './ThreadActions.tsx';
import { EmptySlot } from './ThreadAssign.tsx';
import { HolderBar, type HolderLineProps, ReminderLine } from './ThreadLines.tsx';
import { ThreadMenu } from './ThreadSheets.tsx';
import { ThreadTimeline } from './ThreadTimeline.tsx';
import { replyTime } from './update-results.ts';

function show(ui: ReactNode) {
  const translator = createI18n({ catalogs: [{ en, es }], locale: 'en' });
  return render(<I18nProvider translator={translator}>{ui}</I18nProvider>);
}

const tap = (words: string) => fireEvent.click(screen.getByText(words));
const sam = { name: 'Sam Okafor', hue: 210, team: true };
const maya = { name: 'Maya Torres', hue: 25, team: true };
const priya = { name: 'Priya Nair', hue: 270 };

/** A holder bar's props: nobody holds it, Maya looks; each case changes what it needs. */
function holder(more: Partial<HolderLineProps> = {}) {
  return {
    holding: { kind: 'nobody' },
    role: 'owner',
    onHold: vi.fn(),
    onTake: vi.fn(),
    onHand: vi.fn(),
    onAsk: vi.fn(),
    ...more,
  } satisfies HolderLineProps;
}

describe('the holder bar (INBOX-10)', () => {
  it('nobody holds it: the dashed (+) slot, and "I’m on it" as a quiet action', () => {
    const p = holder();
    show(<HolderBar {...p} address="hello@" />);
    expect(screen.getByText('No one has this yet')).toBeTruthy();
    tap("I'm on it");
    expect(p.onHold).toHaveBeenCalled();
  });

  it('a teammate holds it: Take it; she holds it: Hand to Sam', () => {
    const mate = holder({ holding: { kind: 'mate', who: sam, first: 'Sam' } });
    show(<HolderBar {...mate} address="hello@" />);
    tap('Take it');
    expect(mate.onTake).toHaveBeenCalled();
    const mine = holder({ holding: { kind: 'me', who: maya }, handTo: 'Sam' });
    show(<HolderBar {...mine} address="hello@" />);
    tap('Hand to Sam');
    expect(mine.onHand).toHaveBeenCalled();
  });

  it('denied, she asks in a note, and not again once the composer is a note', () => {
    const asks = holder({ holding: { kind: 'mate', who: maya, first: 'Maya' }, denied: true });
    const { unmount } = show(<HolderBar {...asks} address="hello@" />);
    tap('Ask in a note');
    expect(asks.onAsk).toHaveBeenCalled();
    unmount();
    show(<HolderBar {...asks} noting address="hello@" />);
    expect(screen.queryByText('Ask in a note')).toBeNull();
  });

  it('on a teammate’s own address, her yes says until when, in place of asking', () => {
    const own = holder({ own: 'Maya', role: 'teammate' });
    const { unmount } = show(<HolderBar {...own} address="maya@" />);
    expect(screen.getByText('Maya’s own mail')).toBeTruthy();
    expect(screen.getByText('Ask in a note')).toBeTruthy();
    unmount();
    const until = show(
      <HolderBar {...own} sendsAs={{ name: 'Maya', until: '6:00 PM' }} address="maya@" />,
    );
    expect(screen.getByText('You may send as Maya until 6:00 PM')).toBeTruthy();
    expect(screen.queryByText('Ask in a note')).toBeNull();
    until.unmount();
    show(<HolderBar {...own} sendsAs={{ name: 'Maya' }} address="maya@" />);
    expect(screen.getByText('You may send as Maya')).toBeTruthy();
  });

  it('a watcher sees "Watching", with the holder’s face and nothing to take', () => {
    const watch = holder({ role: 'watcher', holding: { kind: 'mate', who: sam, first: 'Sam' } });
    show(<HolderBar {...watch} address="hello@" />);
    expect(screen.getByText('Watching')).toBeTruthy();
    expect(screen.queryByText('Take it')).toBeNull();
    show(<EmptySlot />);
  });
});

describe('a reminder that came back (INBOX-23)', () => {
  it('offers Done and "Remind me again", never a cancel', () => {
    const onDone = vi.fn();
    const onAgain = vi.fn();
    show(<ReminderLine since="Monday" onDone={onDone} onAgain={onAgain} />);
    expect(screen.queryByText('Cancel reminder')).toBeNull();
    tap('Done');
    tap('Remind me again');
    expect(onDone).toHaveBeenCalled();
    expect(onAgain).toHaveBeenCalled();
  });
});

describe('Forward and Reply all ("→ Forward", INBOX-23)', () => {
  it('a computer’s newest mail head has them as glyphs, said aloud', () => {
    const onReplyAll = vi.fn();
    const onForward = vi.fn();
    const { unmount } = show(
      <MailTools others="Nadia" onReplyAll={onReplyAll} onForward={onForward} />,
    );
    fireEvent.click(screen.getByLabelText('Reply all'));
    fireEvent.click(screen.getByLabelText('Forward'));
    expect(onReplyAll).toHaveBeenCalled();
    expect(onForward).toHaveBeenCalled();
    unmount();
    show(<MailTools others="Nadia" replyAll onReplyAll={onReplyAll} onForward={onForward} />);
    expect(screen.getByLabelText('Reply to the sender only')).toBeTruthy();
  });

  it('a phone has them in "…", Reply all only when others were on it', () => {
    const p = {
      ...holder(),
      open: true,
      onSnooze: vi.fn(),
      onDone: vi.fn(),
      onClose: vi.fn(),
      onReplyAll: vi.fn(),
      onForward: vi.fn(),
    };
    const { unmount } = show(<ThreadMenu {...p} />);
    expect(screen.queryByText('Reply all')).toBeNull();
    tap('Forward');
    expect(p.onForward).toHaveBeenCalled();
    unmount();
    show(<ThreadMenu {...p} others="Nadia" replyAll />);
    tap('Reply to the sender only');
    expect(p.onReplyAll).toHaveBeenCalled();
  });
});

const actions: MailActions = {
  onImages: vi.fn(),
  onTrust: vi.fn(),
  onWhole: vi.fn(),
  onQuoted: vi.fn(),
  onFile: vi.fn(),
};

const para = (id: string, text: string) => ({ kind: 'para' as const, id, text });

/** Maya's reply with a deck and Sam copied, under Priya's question, then Sam's note. */
const entries = (more: Partial<Extract<ThreadEntry, { kind: 'message' }>> = {}): ThreadEntry[] => [
  {
    kind: 'message',
    id: 'm1',
    from: 'them',
    who: priya,
    body: 'Two questions before Thursday.',
    time: 'Today, 8:02 AM',
    day: 'Nov 26',
    address: 'maya@',
  },
  {
    kind: 'note',
    id: 'n1',
    who: sam,
    first: 'Sam',
    body: '@Maya churn is monthly.',
    time: 'Today, 8:10 AM',
    clock: '8:10 AM',
    day: 'Nov 26',
  },
  {
    kind: 'message',
    id: 'm2',
    from: 'team',
    who: maya,
    body: 'Hi Priya, the new deck has the cohort table.',
    time: 'Today, 8:20 AM',
    day: 'Nov 26',
    address: 'maya@',
    cc: 'Sam Okafor',
    mail: {
      blocks: [para('p1', 'Hi Priya, the new deck has the cohort table.')],
      quoted: 'On Nov 25, Priya wrote: …',
      files: [{ id: 'f1', name: 'Deck.pdf', kind: 'pdf', size: '3.2 MB' }],
      sender: 'maya@lumennotes.example',
    },
    ...more,
  },
];

describe('the thread on a phone (INBOX-11, SYS-09)', () => {
  it('a note’s head is the first name and the clock time under an email of that day', () => {
    show(<ThreadTimeline entries={entries()} layout="chat" mail={actions} />);
    expect(screen.getByText('Sam')).toBeTruthy();
    expect(screen.getByText('8:10 AM')).toBeTruthy();
    expect(screen.queryByText('Sam Okafor')).toBeNull();
  });

  it('a note after another day’s email keeps its day', () => {
    const [first, note] = entries();
    const earlier = { ...first, day: 'Nov 25' } as ThreadEntry;
    show(<ThreadTimeline entries={[earlier, note as ThreadEntry]} layout="chat" />);
    expect(screen.getByText('Today, 8:10 AM')).toBeTruthy();
  });

  it('plain mail with files and history stays a bubble, with them under it and Cc said', () => {
    show(<ThreadTimeline entries={entries()} layout="chat" mail={actions} />);
    expect(screen.getByText('Hi Priya, the new deck has the cohort table.')).toBeTruthy();
    expect(screen.getByText('Deck.pdf')).toBeTruthy();
    expect(screen.getByText('Cc: Sam Okafor')).toBeTruthy();
    tap('Show earlier');
    expect(actions.onQuoted).toHaveBeenCalledWith('m2');
  });

  it('mail laid out as a page takes the width, as a card with the sender’s name', () => {
    const page = entries({
      mail: {
        blocks: [{ kind: 'heading', id: 'h', text: 'Issue 4' }, para('p', 'This week.')],
        sender: 'news@smallteams.example',
      },
    });
    show(<ThreadTimeline entries={page} layout="chat" mail={actions} />);
    expect(screen.getByText('Issue 4')).toBeTruthy();
    expect(screen.getByText('Maya Torres')).toBeTruthy();
  });

  it('on a computer the newest mail block carries the tools', () => {
    show(
      <ThreadTimeline
        entries={entries()}
        layout="mail"
        mail={actions}
        tools={<MailTools onReplyAll={vi.fn()} onForward={vi.fn()} />}
      />,
    );
    expect(screen.getAllByLabelText('Forward')).toHaveLength(1);
  });
});

describe('what decides a bubble (INBOX-11)', () => {
  it('pictures, a doubtful sender, a clipped mail or any block but a paragraph lay it out', () => {
    const blocks = [para('a', 'Hi.')];
    expect(laidOut({ blocks })).toBe(false);
    expect(laidOut({ blocks, images: 'waiting' })).toBe(true);
    expect(laidOut({ blocks, unconfirmed: 'We couldn’t confirm it' })).toBe(true);
    expect(laidOut({ blocks: [...blocks, para('b', 'Two.')], clipAt: 1 })).toBe(true);
    expect(laidOut({ blocks, clipAt: 1 })).toBe(false);
    expect(laidOut({ blocks: [{ kind: 'image', id: 'i', alt: 'A sketch' }] })).toBe(true);
  });

  it('nothing under a bubble when the mail has neither history nor files', () => {
    const words = { earlier: 'Show earlier', hideEarlier: 'Hide earlier' };
    const { container } = show(<MailUnder blocks={[]} words={words as never} />);
    expect(container.textContent).toBe('');
  });

  it('the history opens under the bubble, on her side', () => {
    const words = { earlier: 'Show earlier', hideEarlier: 'Hide earlier' };
    show(<MailUnder blocks={[]} quoted="Earlier words" quotedOpen end words={words as never} />);
    expect(screen.getByText('Hide earlier')).toBeTruthy();
    expect(screen.getByText('Earlier words')).toBeTruthy();
  });

  it('a note’s clock is the time alone', () => {
    expect(clockOf('en-US', '2026-11-26T13:10:00.000Z')).toMatch(/\d{1,2}:10/);
  });
});

describe('the replies on Results (INBOX-21)', () => {
  it('say a reply’s time short, with the year only when it isn’t this year’s', () => {
    const now = Date.parse('2026-11-26T13:20:00.000Z');
    expect(replyTime('en-US', '2026-11-19T18:22:00.000Z', now)).not.toMatch(/2026/);
    expect(replyTime('en-US', '2025-11-19T18:22:00.000Z', now)).toMatch(/2025/);
  });
});
