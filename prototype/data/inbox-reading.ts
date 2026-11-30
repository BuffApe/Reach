/**
 * Mail that reads well, and mail that shouldn't get in (C-112, C-113): a long newsletter nobody on
 * the team ever wrote to, a "PayPal" mail whose sender couldn't be confirmed, a customer the
 * provider filed as spam by mistake, and the yearly plan Sam answered as Maya while she flew.
 * Senders outside her people are on `.example` domains. Made up, never real.
 */
import type { Conversation } from './inbox.ts';
import type { MailPart } from './inbox-mail.ts';
import { msg } from './inbox-morning.ts';
import { pastUse, samReply } from './send-as.ts';

const para = (id: string, text: string): MailPart => ({ kind: 'para', id, text });
const heading = (id: string, text: string): MailPart => ({ kind: 'heading', id, text });

/** Issue 48 of a newsletter she signed up for with hello@: long, with pictures and links. */
const letter: readonly MailPart[] = [
  heading('n1', 'Issue 48: how small teams price their plans'),
  { kind: 'image', id: 'n2', alt: 'A chart of seat prices across 40 tools' },
  para(
    'n3',
    'This week we looked at how 40 small software companies price a team plan. Most charge per seat; the calm ones charge per team, and say so on one line.',
  ),
  {
    kind: 'link',
    id: 'n4',
    text: 'Read the whole study',
    href: 'https://smallteams.example/issues/48?ref=mail',
  },
  heading('n5', 'Founder of the week'),
  { kind: 'image', id: 'n6', alt: 'A founder at her desk, with two laptops' },
  para(
    'n7',
    'Two founders, one shared inbox, and a rule: whoever opens it first answers it. We asked how they keep it from getting loud.',
  ),
  para(
    'n8',
    'Next week: yearly plans, and why two months free beats a discount nobody can work out.',
  ),
  { kind: 'link', id: 'n9', text: 'Unsubscribe', href: 'https://smallteams.example/u/7f3a9c' },
];

/** A mail that says it is from PayPal; the provider couldn't confirm that, and its link goes elsewhere. */
const phish: readonly MailPart[] = [
  heading('pp1', 'Your account is on hold'),
  para(
    'pp2',
    'We noticed unusual activity on your account. Confirm your details within 24 hours to keep it open.',
  ),
  {
    kind: 'link',
    id: 'pp3',
    text: 'Confirm your account',
    href: 'https://paypal-account-check.example/login',
  },
];

export const readingThreads: readonly Conversation[] = [
  {
    id: 'conversation-letter-48',
    with: 'The Small Teams Letter',
    address: 'letter@smallteams.example',
    to: 'hello',
    subject: 'Issue 48: how small teams price their plans',
    messages: [
      {
        ...msg(
          'n1',
          'them',
          '2026-11-20T11:00:00Z',
          'This week we looked at how 40 small software companies price a team plan.',
        ),
        parts: letter,
        clipAt: 4,
      },
    ],
    notes: [],
    events: [],
    holder: null,
    unread: true,
    state: 'open',
  },
  {
    id: 'conversation-paypal-hold',
    with: 'PayPal',
    address: 'service@paypal.example',
    to: 'support',
    subject: 'Your account is on hold',
    messages: [
      {
        ...msg(
          'pp1',
          'them',
          '2026-11-20T09:12:00Z',
          'We noticed unusual activity on your account. Confirm your details within 24 hours.',
        ),
        parts: phish,
        unconfirmed: 'paypal.example',
      },
    ],
    notes: [],
    events: [],
    holder: null,
    unread: true,
    state: 'spam',
  },
  {
    id: 'conversation-leo-seats',
    with: 'Leo Marsh',
    to: 'hello',
    subject: 'Order for 12 seats',
    messages: [
      msg(
        'lm1',
        'them',
        '2026-11-19T21:30:00Z',
        "Hi, we'd like 12 seats for the design team from December. The order form is here: forms.example/lumen-12. Can you invoice us?\n\nLeo",
      ),
    ],
    notes: [],
    events: [],
    holder: null,
    unread: true,
    state: 'spam',
  },
  {
    // Sam answered as Maya while she flew, with her yes (send-as.ts): "Sent by Sam as Maya".
    id: 'conversation-marcus-yearly',
    with: 'Marcus Bell',
    to: 'maya',
    subject: samReply.subject.replace(/^Re:\s*/, ''),
    messages: [
      msg(
        'my1',
        'them',
        '2026-11-17T14:40:00Z',
        'Hi Maya, could we move the team to a yearly plan? We are five now.\n\nMarcus',
      ),
      {
        ...msg(
          'my2',
          'sam',
          pastUse.at,
          'Hi Marcus, yes: a yearly plan for five is two months free. It starts on your next bill.\n\nMaya',
        ),
        as: 'maya',
      },
    ],
    notes: [],
    events: [],
    // Mail to her own address stays hers, even when Sam answers it as her.
    holder: 'maya',
    unread: false,
    state: 'done',
  },
];
