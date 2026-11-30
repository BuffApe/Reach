/**
 * Every conversation on her four addresses the morning after the CSV export update went (C-020 to
 * C-116, journeys 3 and 10), newest first: the morning's (`inbox-morning.ts`), then the older ones,
 * the snoozed and the done. The team, the addresses and the kinds of people are in `inbox.ts`.
 * Made up, never real.
 */
import type { Conversation, InboxMessage } from './inbox.ts';
import { morningThreads, msg, replyAt, replyWords } from './inbox-morning.ts';
import { readingThreads } from './inbox-reading.ts';

/** Tomas's thread: three weeks of back and forth, so the older mails fold (the long timeline). */
const tomas: readonly InboxMessage[] = [
  msg(
    't1',
    'them',
    '2026-10-28T15:00:00Z',
    "Hi, we're a small studio and love Lumen Notes. Is there a price for 8 seats, billed yearly?\n\nTomas",
  ),
  msg(
    't2',
    'maya',
    '2026-10-28T16:30:00Z',
    'Hi Tomas, thank you. Yes: a yearly plan for 8 seats is two months free. Want me to set it up?\n\nMaya',
  ),
  msg(
    't3',
    'them',
    '2026-10-30T14:10:00Z',
    'That works. Can we add people later in the year?\n\nTomas',
  ),
  msg(
    't4',
    'maya',
    '2026-10-30T15:00:00Z',
    'Yes, any time. You pay only for the months left.\n\nMaya',
  ),
  msg(
    't5',
    'them',
    '2026-11-03T17:20:00Z',
    'Great. Our accountant needs an invoice with our tax number on it.\n\nTomas',
  ),
  msg('t6', 'maya', '2026-11-03T18:00:00Z', "Of course. Send it over and I'll add it.\n\nMaya"),
  msg('t7', 'them', '2026-11-06T13:45:00Z', "Here it is. It's on the letter I attached.\n\nTomas"),
  msg(
    't8',
    'maya',
    '2026-11-09T14:30:00Z',
    'Done. Your invoice is in your account, under Billing.\n\nMaya',
  ),
  msg(
    't9',
    'them',
    '2026-11-13T16:05:00Z',
    'Thanks. One more: can two of us share a notebook and keep the rest private?\n\nTomas',
  ),
  msg(
    't10',
    'them',
    '2026-11-16T15:20:00Z',
    'Hi again. Just checking on my question about sharing one notebook. No rush.\n\nTomas',
  ),
];

/** Every conversation on her four addresses, newest first; then what C-112 and C-113 add. */
export const conversations: readonly Conversation[] = [
  ...morningThreads,
  ...readingThreads,
  {
    id: 'conversation-tomas-seats',
    with: 'Tomas Rivera',
    to: 'hello',
    subject: 'Team plan for 8 people?',
    messages: tomas,
    notes: [],
    events: [],
    holder: null,
    unread: false,
    state: 'open',
  },
  {
    id: 'conversation-lena-portfolio',
    with: 'Lena Haugen',
    to: 'maya',
    subject: 'Portfolio and availability',
    messages: [
      msg(
        'l1',
        'them',
        '2026-11-13T16:00:00Z',
        "Hi Maya, here's my portfolio. I could start in January, three days a week.\n\nLena",
      ),
      msg(
        'l2',
        'maya',
        '2026-11-16T14:10:00Z',
        'Thank you, Lena. I love the onboarding work. Could you do a short paid trial in December, two weeks at your day rate?\n\nMaya',
      ),
    ],
    notes: [],
    events: [{ id: 'le1', kind: 'held', by: 'maya', at: '2026-11-13T16:30:00Z' }],
    holder: 'maya',
    unread: false,
    state: 'open',
    // "Remind me if no reply" on a date: this morning. Nobody answered, so it is back.
    remindAt: '2026-11-20T13:00:00Z',
  },
  {
    id: 'conversation-marcus-quote',
    with: 'Marcus Bell',
    to: 'hello',
    subject: 'Quick quote for a piece on note apps',
    messages: [
      msg(
        'm1',
        'them',
        '2026-11-15T17:30:00Z',
        "Hi Maya, I'm writing about small teams building calm tools. Would you have five minutes for a quote this week?\n\nMarcus",
      ),
    ],
    notes: [],
    events: [],
    holder: null,
    unread: false,
    state: 'open',
  },
  {
    id: 'conversation-ines-invoice',
    with: 'Ines Duarte',
    to: 'support',
    subject: 'Invoice for October',
    messages: [
      msg(
        'i1',
        'them',
        '2026-11-18T15:10:00Z',
        'Could you send October’s invoice again? Our finance team lost it.\n\nInes',
      ),
    ],
    notes: [],
    events: [{ id: 'ie1', kind: 'held', by: 'maya', at: '2026-11-18T15:30:00Z' }],
    holder: 'maya',
    unread: false,
    state: 'snoozed',
    snoozedUntil: '2026-11-23T13:00:00Z',
  },
  {
    id: 'conversation-theo-folders',
    with: 'Theo Park',
    to: 'hello',
    subject: 'Folders inside folders?',
    messages: [
      msg(
        'th1',
        'them',
        '2026-11-17T20:00:00Z',
        "Any plans for folders inside folders? I'd pay more for it.\n\nTheo",
      ),
    ],
    notes: [],
    events: [],
    holder: null,
    unread: false,
    state: 'snoozed',
    snoozedUntil: '2026-11-26T13:00:00Z',
  },
  {
    id: 'conversation-priya-tags',
    with: 'Priya Nair',
    to: 'hello',
    subject: 'Re: The CSV export is live',
    messages: [
      msg('pt1', 'them', replyAt('reply-1'), `${replyWords('reply-1')}\n\nPriya`),
      msg(
        'pt2',
        'maya',
        '2026-11-19T16:10:00Z',
        'Hi Priya, it does: your tags are the last column of the file.\n\nMaya',
      ),
    ],
    notes: [],
    events: [],
    holder: 'maya',
    unread: false,
    state: 'done',
    answersUpdate: true,
  },
  {
    id: 'conversation-ana-thanks',
    with: 'Ana Ruiz',
    to: 'support',
    subject: 'The export worked',
    messages: [
      msg('a1', 'them', '2026-11-18T14:00:00Z', 'The new export worked. Thank you both.\n\nAna'),
    ],
    notes: [],
    events: [],
    holder: 'sam',
    unread: false,
    state: 'done',
  },
];
