/**
 * The conversations that came in or moved since yesterday, newest first (C-020 to C-116, journey
 * 10): her investor's reply, Dana's reply to the update (`replies.ts`), Sam's mention, a customer
 * who turned email off, a supplier's contract, and what Sam holds. Made up, never real.
 */
import { type Conversation, INBOX_NOW, type InboxMessage } from './inbox.ts';
import { novemberDeck } from './inbox-mail.ts';
import { replies } from './replies.ts';

export const msg = (
  id: string,
  from: InboxMessage['from'],
  at: string,
  body: string,
): InboxMessage => ({
  id,
  from,
  at,
  body,
});

const reply = (id: string) => replies.find((r) => r.id === id);
export const replyWords = (id: string) => reply(id)?.words ?? '';
export const replyAt = (id: string) => reply(id)?.at ?? INBOX_NOW;

/** The morning's conversations, newest first. */
export const morningThreads: readonly Conversation[] = [
  {
    id: 'conversation-priya-update',
    with: 'Priya Nair',
    to: 'maya',
    subject: 'Re: Lumen Notes, November update',
    messages: [
      msg(
        'p1',
        'them',
        '2026-10-02T21:30:00Z',
        "Maya, great to meet you at demo day. I liked how calm the product feels. Send me your monthly updates, and let's talk again in the new year.\n\nPriya",
      ),
      msg(
        'p2',
        'maya',
        '2026-10-03T14:05:00Z',
        "Thanks Priya, it was good to meet you too. I'll add you to the monthly updates.\n\nMaya",
      ),
      {
        ...msg(
          'p3',
          'maya',
          '2026-11-12T14:14:00Z',
          'Hi Priya, here is our November update. Weekly writers are up 31%, and churn fell to 2.1%. The deck is attached.\n\nMaya',
        ),
        files: [novemberDeck],
      },
      msg(
        'p4',
        'them',
        '2026-11-20T13:02:00Z',
        'Maya, great progress on retention.\n\nTwo questions before Thursday: what drove the jump in weekly writers, beyond shared notebooks? And is the 2.1% churn monthly, on paying teams only?\n\nPriya',
      ),
    ],
    notes: [
      {
        id: 'pn1',
        by: 'sam',
        at: '2026-11-20T13:10:00Z',
        body: '@Maya churn is monthly, paying teams only. The cohort table on slide 6 shows it.',
      },
    ],
    events: [],
    // Mail to her own address is hers from the start (C-021, J10).
    holder: 'maya',
    unread: true,
    state: 'open',
  },
  {
    id: 'conversation-dana-weekly',
    with: 'Dana Whitfield',
    to: 'hello',
    subject: 'Re: The CSV export is live',
    messages: [
      msg('d1', 'them', replyAt('reply-3'), `${replyWords('reply-3')}\n\nDana`),
      msg(
        'd2',
        'sam',
        '2026-11-19T19:05:00Z',
        "Not yet, Dana, but it's close. Until then, Settings, then Export makes a fresh file any time.\n\nSam",
      ),
      msg(
        'd3',
        'them',
        '2026-11-20T12:48:00Z',
        "Thanks Sam. Could it at least remind me each Friday, so I don't forget?\n\nDana",
      ),
    ],
    notes: [],
    events: [{ id: 'de1', kind: 'held', by: 'sam', at: '2026-11-19T18:40:00Z' }],
    holder: 'sam',
    unread: true,
    state: 'open',
    replying: 'sam',
    answersUpdate: true,
  },
  {
    id: 'conversation-omar-pilot',
    with: 'Omar Haddad',
    to: 'hello',
    subject: 'Pilot in March?',
    messages: [
      {
        ...msg(
          'o1',
          'them',
          '2026-11-19T19:05:00Z',
          'Hi both, our team would like to run a pilot with Lumen Notes in March, for about 40 people. Could we have a call next week? Nadia runs the pilot on our side.\n\nOmar',
        ),
        // Nadia, on his team, is on the mail too: Reply all answers both (C-111).
        cc: ['Nadia Haddad'],
      },
    ],
    notes: [
      {
        id: 'on1',
        by: 'sam',
        at: '2026-11-20T12:30:00Z',
        body: '@Maya can you join the call? They asked about the March pilot, and you know the pricing best.',
      },
    ],
    events: [{ id: 'oe1', kind: 'held', by: 'sam', at: '2026-11-19T19:30:00Z' }],
    holder: 'sam',
    unread: true,
    state: 'open',
  },
  {
    id: 'conversation-hana-export',
    with: 'Hana Okafor',
    to: 'support',
    subject: 'Can I still get my notes out?',
    messages: [
      msg(
        'h1',
        'them',
        '2026-11-20T11:40:00Z',
        'Hi, I turned your emails off, but I still use the app. How do I export all my notes before I switch phones?\n\nHana',
      ),
    ],
    notes: [],
    events: [],
    holder: null,
    unread: true,
    state: 'open',
  },
  {
    id: 'conversation-wen-contract',
    with: 'Wen Zhao',
    to: 'maya',
    subject: 'Contractor agreement, final',
    messages: [
      msg(
        'w1',
        'maya',
        '2026-11-17T15:40:00Z',
        'Hi Wen, two small changes on page 3: the start date is December 1, and invoices are monthly. Thank you.\n\nMaya',
      ),
      {
        ...msg(
          'w2',
          'them',
          '2026-11-19T22:15:00Z',
          "Attached is the final version with your two changes, and a sketch of the new onboarding screens. Sign whenever you're ready.\n\nWen",
        ),
        // Maya has written to Wen, so the sketch from her studio's server shows (C-112).
        parts: [
          {
            kind: 'para',
            id: 'w2a',
            text: 'Attached is the final version with your two changes, and a sketch of the new onboarding screens.',
          },
          { kind: 'image', id: 'w2b', alt: 'A sketch of three onboarding screens' },
          { kind: 'para', id: 'w2c', text: "Sign whenever you're ready." },
          { kind: 'para', id: 'w2d', text: 'Wen' },
        ],
        files: [
          { id: 'wf1', name: 'Contractor agreement, final.pdf', kind: 'pdf', bytes: 253_952 },
          { id: 'wf2', name: 'Onboarding sketch.png', kind: 'image', bytes: 1_468_006 },
          { id: 'wf3', name: 'Invoice schedule.xlsx', kind: 'sheet', bytes: 18_432 },
        ],
      },
    ],
    notes: [],
    events: [{ id: 'we1', kind: 'held', by: 'maya', at: '2026-11-19T22:40:00Z' }],
    holder: 'maya',
    unread: false,
    state: 'open',
  },
  {
    id: 'conversation-jamal-sign-in',
    with: 'Jamal Reid',
    to: 'support',
    subject: "Can't sign in on my new phone",
    messages: [
      msg(
        'j1',
        'them',
        '2026-11-19T16:20:00Z',
        'The sign-in code never arrives on my new phone. The old one still works.\n\nJamal',
      ),
      msg(
        'j2',
        'sam',
        '2026-11-19T16:45:00Z',
        "Hi Jamal, sorry about that. I've sent a new code to your email; it works for 10 minutes.\n\nSam",
      ),
      {
        ...msg('j3', 'them', '2026-11-19T17:02:00Z', "Got it, I'm in. Thanks.\n\nJamal"),
        // A plain reply that repeats the mails before it: folded, since the thread has them (C-112).
        quoted:
          "On Thu, Nov 19, Sam Okafor wrote:\nHi Jamal, sorry about that. I've sent a new code to your email; it works for 10 minutes.\nSam\n\nOn Thu, Nov 19, Jamal Reid wrote:\nThe sign-in code never arrives on my new phone. The old one still works.",
      },
    ],
    notes: [],
    events: [{ id: 'je1', kind: 'held', by: 'sam', at: '2026-11-19T16:30:00Z' }],
    holder: 'sam',
    unread: false,
    state: 'open',
  },
  {
    id: 'conversation-ravi-coffee',
    with: 'Ravi Menon',
    to: 'sam',
    subject: 'Coffee next week?',
    messages: [
      msg(
        'r1',
        'them',
        '2026-11-19T14:00:00Z',
        "Sam, are you around next week? I'd love to show you what we built on your export.\n\nRavi",
      ),
    ],
    notes: [],
    events: [],
    holder: 'sam',
    unread: false,
    state: 'open',
  },
];
