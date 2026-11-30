import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { MessageBubbleShowcase } from '../../../../design/components/MessageBubble.showcase.tsx';
import { MessageBubble } from '../../../../design/components/MessageBubble.tsx';
import { TimelineShowcase } from '../../../../design/components/Timeline.showcase.tsx';
import { Timeline, type TimelineItem } from '../../../../design/components/Timeline.tsx';
import en from '../i18n/en.ts';
import es from '../i18n/es.json' with { type: 'json' };

function show(ui: ReactNode, locale: 'en' | 'es' = 'en') {
  const translator = createI18n({ catalogs: [{ en, es }], locale });
  return render(<I18nProvider translator={translator}>{ui}</I18nProvider>);
}

const tap = (words: string) => fireEvent.click(screen.getByText(words));
const words = {
  private: 'Only the team sees this',
  loading: 'One moment',
  loadingBody: 'Getting the history.',
  emptyTitle: 'No history yet',
  emptyBody: 'Nothing here.',
  errorTitle: "Couldn't load the history",
  errorBody: 'Try again.',
  retry: 'Try again',
};

const ana = { name: 'Ana Ruiz', hue: 140 };
const sam = { name: 'Sam', hue: 210, team: true };

const items: TimelineItem[] = [
  { kind: 'day', id: 'd', label: 'Today' },
  {
    kind: 'message',
    id: 'm',
    channel: 'voicemail',
    direction: 'in',
    who: ana,
    channelLabel: 'Voicemail',
    line: 'Sales line',
    summary: 'Leaking tap; wants a call back.',
    body: 'Hi, this is Ana.',
    duration: '0:42',
    time: '9:05 AM',
  },
  {
    kind: 'call',
    id: 'c',
    label: 'Missed call',
    detail: 'No voicemail was left.',
    channelLabel: 'Phone · Sales line',
    time: '9:00 AM',
  },
  { kind: 'holder', id: 'h', label: 'Sam has this', who: sam },
  {
    kind: 'note',
    id: 'n',
    who: { name: 'Maya', team: true },
    body: '@Sam prefers texts.',
    time: '9:10 AM',
  },
  { kind: 'event', id: 'e', label: 'Signed up for the beta', time: '9:11 AM' },
  { kind: 'stage', id: 's', label: 'Moved to Customer', time: '9:12 AM' },
  {
    kind: 'ai',
    id: 'a',
    label: 'Reach drafted a reply',
    detail: 'Offers Thursday at 3.',
    confidence: 'high',
    confidenceLabel: 'High confidence',
    time: '9:13 AM',
  },
  { kind: 'replying', id: 'r', who: sam, label: 'Sam is replying' },
];

/** A text from Ana, two in a row, then one back from Sam. */
const texts = (onPress?: () => void): TimelineItem[] => [
  {
    kind: 'message',
    id: 't1',
    channel: 'text',
    direction: 'in',
    who: ana,
    body: 'First',
    time: '9:00 AM',
    onPress,
  },
  {
    kind: 'message',
    id: 't2',
    channel: 'text',
    direction: 'in',
    who: ana,
    body: 'Second',
    time: '9:01 AM',
  },
  {
    kind: 'message',
    id: 't3',
    channel: 'text',
    direction: 'out',
    who: sam,
    body: 'Back',
    time: '9:05 AM',
  },
];

describe('MessageBubble', () => {
  it('says the line it is on, and a voicemail’s summary above its transcript', () => {
    show(
      <MessageBubble
        channel="voicemail"
        direction="in"
        who={ana}
        channelLabel="Voicemail"
        line="Sales line"
        summary="Leaking tap."
        body="Hi, this is Ana."
        duration="0:42"
        time="9:05 AM"
      />,
    );
    expect(screen.getByText('Sales line')).toBeTruthy();
    expect(screen.getByText('Leaking tap.')).toBeTruthy();
    expect(screen.getByText('Hi, this is Ana.')).toBeTruthy();
  });

  it('is a bubble on a phone: the words, with no time of its own', () => {
    show(
      <MessageBubble
        shape="bubble"
        direction="out"
        who={sam}
        body="See you then."
        time="9:05 AM"
      />,
    );
    expect(screen.getByText('See you then.')).toBeTruthy();
    expect(screen.queryByText('9:05 AM')).toBeNull();
  });
});

describe('Timeline', () => {
  it('shows every kind of item, each with its words', () => {
    show(<Timeline items={items} words={words} />);
    for (const text of [
      'Today',
      'Leaking tap; wants a call back.',
      'Sales line',
      'Missed call',
      'Phone · Sales line',
      'Sam has this',
      'Maya',
      'Only the team sees this',
      '@Sam',
      'Signed up for the beta',
      'Moved to Customer',
      'Reach drafted a reply',
      'High confidence',
      'Sam is replying',
    ]) {
      expect(screen.getByText(text)).toBeTruthy();
    }
  });

  it('keeps the order things happened in', () => {
    show(<Timeline items={items} words={words} />);
    const day = screen.getByText('Today');
    const call = screen.getByText('Missed call');
    expect(day.compareDocumentPosition(call) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('on a computer, folds the older messages to a line that opens with a tap', () => {
    const onOpen = vi.fn();
    show(<Timeline layout="mail" items={texts(onOpen)} words={words} />);
    fireEvent.click(screen.getByRole('button', { name: 'Ana Ruiz. First. 9:00 AM' }));
    expect(onOpen).toHaveBeenCalledOnce();
    expect(screen.queryByRole('button', { name: /Back/ })).toBeNull();
  });

  it('on a phone, puts the time only between groups of bubbles', () => {
    show(<Timeline layout="chat" items={texts()} words={words} />);
    expect(screen.getByText('9:00 AM')).toBeTruthy();
    expect(screen.queryByText('9:01 AM')).toBeNull();
    expect(screen.getByText('9:05 AM')).toBeTruthy();
  });

  it('offers earlier ones when it is long', () => {
    const onEarlier = vi.fn();
    show(
      <Timeline items={items} words={words} earlierLabel="Show earlier" onEarlier={onEarlier} />,
    );
    tap('Show earlier');
    expect(onEarlier).toHaveBeenCalledOnce();
  });

  it('says it is loading, empty, or did not load, and retries', () => {
    const onRetry = vi.fn();
    const first = show(<Timeline items={[]} words={words} status="loading" />);
    expect(screen.getByText('One moment')).toBeTruthy();
    first.unmount();
    const second = show(<Timeline items={[]} words={words} status="empty" />);
    expect(screen.getByText('No history yet')).toBeTruthy();
    second.unmount();
    show(<Timeline items={[]} words={words} status="error" onRetry={onRetry} />);
    tap('Try again');
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it('says empty when it has no items', () => {
    show(<Timeline items={[]} words={words} />);
    expect(screen.getByText('No history yet')).toBeTruthy();
  });
});

describe('TimelineShowcase and MessageBubbleShowcase', () => {
  it('show every state, in English and in Spanish', () => {
    const first = show(
      <>
        <TimelineShowcase />
        <MessageBubbleShowcase />
      </>,
    );
    expect(screen.getByText('Every kind of item')).toBeTruthy();
    expect(screen.getByText('Phone: theirs')).toBeTruthy();
    first.unmount();
    show(
      <>
        <TimelineShowcase />
        <MessageBubbleShowcase />
      </>,
      'es',
    );
    expect(screen.getByText('Todos los tipos de elemento')).toBeTruthy();
    expect(screen.getByText('Teléfono: los suyos')).toBeTruthy();
  });
});
