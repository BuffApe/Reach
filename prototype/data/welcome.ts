/**
 * The welcome series (C-034): three emails over a week to anyone who signs up in Lumen Notes, from
 * her product's sign-up event (C-009), in her words from the website and what Reach knows. It goes
 * only to people who agreed to product updates (C-059), through the gate; who never opens one gets
 * no more. Turning it on takes over from her flow "Welcome new people", so nobody gets two. Its
 * third email is C-033's first-week check-in, folded in (PLAY-06): it asks how the week went, and
 * she is told who replies. It imports only types from `playbooks.ts`, which lists it. Sample
 * content, in English.
 */
import type { StepRec } from './flow-types.ts';
import type { PlaybookRec } from './playbooks.ts';

const from = 'hello@lumennotes.example';

/** Her flow that sends one welcome to the same people: the series turns it off (C-068). */
export const OLD_WELCOME = 'welcome';

const mail = (id: string, text: string): StepRec => ({
  id,
  kind: 'do',
  act: 'send',
  text,
  line: from,
});

export const welcome: PlaybookRec = {
  id: 'welcome',
  icon: 'mail',
  name: 'Welcome series',
  line: 'Three emails in someone’s first week; the last asks how it is going.',
  steps: [
    {
      id: 'when',
      kind: 'when',
      title: 'Someone signs up in Lumen Notes',
      detail: 'From your product, from now on: nobody already on your list gets these',
    },
    {
      id: 'mail-1',
      kind: 'do',
      title: 'Send “Welcome to Lumen Notes”',
      detail: `Right away · from ${from}`,
      body: 'Hi {first name}, welcome to Lumen Notes. Write a note the way you think: it sorts itself, and you find it again by asking.\n\nTry one now. Jot down something for this week, then ask ‘what do I need this week?’\n\nIf anything feels off, reply. I read every one.\n\nMaya',
    },
    { id: 'wait-1', kind: 'do', title: 'Wait two days' },
    {
      id: 'opened',
      kind: 'decide',
      title: 'Only those who open them',
      detail: 'Who hasn’t opened the last one is counted, and gets no more',
    },
    {
      id: 'mail-2',
      kind: 'do',
      title: 'Send “Ask it where you put something”',
      detail: `From ${from}`,
      body: 'Hi {first name}, a small trick: you never have to file a note. Ask ‘where did I put the pricing idea?’ and Lumen Notes finds it, even if you called it something else.\n\nMaya',
    },
    { id: 'wait-2', kind: 'do', title: 'Wait five days' },
    {
      id: 'mail-3',
      kind: 'do',
      title: 'Send “Your first week with Lumen Notes”',
      detail: `From ${from}`,
      body: 'Hi {first name}, you have had Lumen Notes a week. How is it going?\n\nIf something got in the way, reply and tell me. I read every one.\n\nMaya',
    },
    // The check-in's last step, folded in with its email (PLAY-06).
    { id: 'tell', kind: 'do', title: 'Tell me if they reply', detail: 'A note on Home' },
  ],
  reach: {
    who: 'Anyone who signs up in Lumen Notes from now on and agreed to product updates. Nobody already on your list, and nobody who asked you to stop.',
    short: 'Who signs up from now on',
  },
  words:
    'From your website (“Notes that sort themselves, so you can find them by asking”) and the questions your people ask, in your voice. In your Lumen Notes email layout, signed by Maya.',
  // Day 0, day 2 and day 7: the last is the first-week check-in.
  signUpDays: [0, 2, 7],
  flow: {
    finished: 0,
    replied: 0,
    sent: 0,
    people: [],
    holds: 0,
    steps: [
      { id: 'when', kind: 'when', text: 'Someone signs up in Lumen Notes' },
      mail('mail-1', 'Send the Welcome email'),
      { id: 'wait-1', kind: 'do', act: 'wait', text: 'Wait two days', wait: '2d' },
      { id: 'opened', kind: 'decide', text: 'Only those who open them' },
      mail('mail-2', 'Send the Ask it email'),
      { id: 'wait-2', kind: 'do', act: 'wait', text: 'Wait five days', wait: '5d' },
      mail('mail-3', 'Send the First week email'),
      {
        id: 'tell',
        kind: 'do',
        act: 'tell',
        text: 'Tell me if they reply',
        who: 'maya',
        how: 'push',
        reply: true,
      },
    ],
    entry: 'Anyone who signs up in Lumen Notes from now on',
    // C-138: it stops for anyone who replies, as every flow can.
    exit: 'Stops after the third email, when they reply, or for anyone who hasn’t opened the last one',
    stopsFor: ['replies'],
    source: { kind: 'event', event: 'signed_up', connected: true },
    topic: 'updates',
  },
};

/** The three emails, in order, with the step that sends each. */
export const WELCOME_EMAILS = ['mail-1', 'mail-2', 'mail-3'] as const;
export type WelcomeEmail = (typeof WELCOME_EMAILS)[number];

/** Someone whose next email is due: when it goes in their time, and whether the gate holds it. */
export interface WelcomeNext {
  id: string;
  name: string;
  email: WelcomeEmail;
  /** When it is due, and their time zone (from her product's event, Q8). */
  at: string;
  zone: string;
  /** It came due in their quiet hours (9 PM to 8 AM), so it waits for 8 AM. */
  quiet?: boolean;
  /** It goes only if they open the email before. */
  ifOpened?: boolean;
}

/**
 * A week after it went on, from the morning's clock (2026-11-19, 10 AM in New York) to a week on:
 * eleven signed up in her product; nine had agreed to product updates and got the first email, the
 * other two are counted and get nothing. Of the nine, two never opened it and get no more, two have
 * had all three, and five are partway, with their next email named. One reply came in, to her inbox.
 * Every one went through the gate; none was skipped for too many emails.
 */
export const WELCOME_WEEK = {
  signedUp: 11,
  notAgreed: 2,
  emails: {
    'mail-1': { sent: 9, opened: 7 },
    'mail-2': { sent: 4, opened: 3 },
    'mail-3': { sent: 2, opened: 1 },
  } satisfies Record<WelcomeEmail, { sent: number; opened: number }>,
  neverOpened: ['Quinn Dunn', 'Sara Rossi'],
  finished: 2,
  replied: 1,
  replier: 'Bea Tanaka',
  /** Who is partway, by when their next email goes; Noor's came due at night, so it waits. */
  next: [
    {
      id: 'n1',
      name: 'Noor Castro',
      email: 'mail-2',
      at: '2026-11-26T16:00:00Z',
      zone: 'America/Los_Angeles',
      quiet: true,
    },
    {
      id: 'n2',
      name: 'Eli Abbott',
      email: 'mail-2',
      at: '2026-11-27T14:40:00Z',
      zone: 'America/New_York',
    },
    {
      id: 'n3',
      name: 'Fatima Hughes',
      email: 'mail-2',
      at: '2026-11-27T15:10:00Z',
      zone: 'America/Chicago',
    },
    {
      id: 'n4',
      name: 'Carlos Grant',
      email: 'mail-3',
      at: '2026-11-28T15:20:00Z',
      zone: 'America/New_York',
    },
    {
      id: 'n5',
      name: 'Dina Novak',
      email: 'mail-3',
      at: '2026-11-30T14:00:00Z',
      zone: 'Europe/London',
      ifOpened: true,
    },
  ] satisfies WelcomeNext[],
};

/** Emails sent in the week: the three emails' own counts, added. */
export const WELCOME_SENT = Object.values(WELCOME_WEEK.emails).reduce((n, e) => n + e.sent, 0);
