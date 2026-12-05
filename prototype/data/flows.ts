/**
 * Flows (C-068): the recipes Maya has, who gets into each and from where, who is in it now, and what
 * each step does. Made up, never real. A flow is a short list, when, decide, do; never a canvas.
 * The names and steps are her own words.
 */
import type { FlowRec, StepRec } from './flow-types.ts';
import { trialMatches } from './flows-people.ts';
import { agreesTo, byName } from './roster.ts';
import { sentBy } from './sends.ts';

export type {
  Act,
  FlowPerson,
  FlowRec,
  FlowStatus,
  Source,
  StepRec,
  StopsFor,
} from './flow-types.ts';

/** The lines she can send from, and the lengths of a wait, and who can be told. */
export const LINES = [
  'hello@lumennotes.example',
  'billing@lumennotes.example',
  'support@lumennotes.example',
] as const;
export const WAITS = ['1d', '2d', '3d', '1w'] as const;
export const WHO = [
  { id: 'maya', name: 'Maya' },
  { id: 'sam', name: 'Sam Okafor' },
] as const;
export const HOWS = ['push', 'email'] as const;

const when = (text: string, detail?: string): StepRec => ({
  id: 'when',
  kind: 'when',
  text,
  detail,
});
const send = (text: string, template: string, line: string): StepRec => ({
  id: 'mail',
  kind: 'do',
  act: 'send',
  text,
  template,
  line,
});
const wait = (text: string, time: string): StepRec => ({
  id: 'wait',
  kind: 'do',
  act: 'wait',
  text,
  wait: time,
});
const tell = (text: string, reply = false): StepRec => ({
  id: 'tell',
  kind: 'do',
  act: 'tell',
  text,
  who: 'maya',
  how: 'push',
  ...(reply ? { reply } : {}),
});

export const recipes = {
  welcome: [
    when('Someone joins your list'),
    send('Send the Welcome email', 'welcome', 'hello@lumennotes.example'),
    tell('Tell me if they reply', true),
  ],
  receipt: [
    when('Your product says an order was paid', 'Your product tells us'),
    send('Send the Receipt', 'receipt', 'billing@lumennotes.example'),
  ],
  thanks: [
    when('A payment arrives in Stripe'),
    send('Send the thank-you', 'thanks', 'hello@lumennotes.example'),
  ],
  trial: [
    when('A trial ends without paying'),
    wait('Wait two days', '2d'),
    send('Send the Trial ended email', 'trial-nudge', 'hello@lumennotes.example'),
    tell('Tell me when they reply', true),
  ],
  dark: [
    when('Someone has used your app for a week'),
    send('Send the Dark mode email', 'dark-mode', 'hello@lumennotes.example'),
  ],
} as const satisfies Record<string, StepRec[]>;

const leaves = 'Stops for anyone who pays or replies';

/** Her flows when she has a few: three running, one waiting for her, one off and not connected. */
export const sampleFlows = (): FlowRec[] => [
  {
    id: 'welcome',
    name: 'Welcome new people',
    status: 'running',
    steps: [...recipes.welcome],
    entry: 'Anyone who signs up from now on',
    exit: 'Stops after the welcome, or when they reply',
    stopsFor: ['replies'],
    source: { kind: 'list', connected: true },
    finished: sentBy('welcome'),
    replied: 4,
    sent: sentBy('welcome'),
    people: [{ id: 'p1', name: 'Jamal Reid', state: 'replied', entered: '2026-11-16T18:10:00Z' }],
    holds: 0,
    template: 'welcome',
    topic: 'updates',
  },
  {
    id: 'receipt',
    name: 'Receipt for every paid order',
    status: 'running',
    steps: [...recipes.receipt],
    entry: 'Anyone who pays for an order',
    exit: 'Stops after the receipt',
    stopsFor: [],
    source: { kind: 'event', event: 'order_paid', agoMinutes: 6, connected: true },
    finished: sentBy('receipt'),
    replied: 0,
    sent: sentBy('receipt'),
    people: [],
    holds: 0,
    transactional: true,
    template: 'receipt',
    topic: null,
  },
  {
    id: 'thanks',
    name: 'Thank someone who pays',
    status: 'running',
    steps: [...recipes.thanks],
    entry: 'Anyone who pays you in Stripe',
    exit: 'Stops after the thank-you',
    stopsFor: [],
    source: { kind: 'stripe', agoMinutes: 95, connected: true },
    finished: sentBy('thanks'),
    replied: 3,
    sent: sentBy('thanks'),
    people: [{ id: 'p1', name: 'Ana Ruiz', state: 'replied', entered: '2026-11-18T07:43:00Z' }],
    holds: 0,
    template: 'thanks',
    topic: 'updates',
  },
  {
    id: 'trial',
    name: 'Follow up after a trial ends',
    status: 'waiting',
    steps: [...recipes.trial],
    entry: 'Anyone whose trial ends without paying',
    exit: leaves,
    stopsFor: ['pays', 'replies'],
    source: { kind: 'event', event: 'trial_ended', agoMinutes: 120, connected: true },
    finished: sentBy('trial'),
    replied: 2,
    sent: sentBy('trial'),
    // Who got in. Ana's trial ended 2 hours ago and she paid 25 minutes later, so the rule took her
    // out (`flow-now.ts`); the three held wait for their plan name.
    people: [
      { id: 'p1', name: 'Priya Nair', state: 'held', entered: '2026-11-17T14:00:00Z' },
      { id: 'p2', name: 'Theo Park', state: 'held', entered: '2026-11-17T15:10:00Z' },
      { id: 'p3', name: 'Leo Marsh', state: 'held', entered: '2026-11-17T15:40:00Z' },
      {
        id: 'p4',
        name: 'Ana Ruiz',
        state: 'waiting',
        entered: '2026-11-18T07:18:00Z',
        at: '2026-11-20T09:00:00',
      },
      { id: 'p5', name: 'Dana Kim', state: 'replied', entered: '2026-11-15T16:20:00Z' },
    ],
    holds: 3,
    holdVar: 'plan name',
    template: 'trial-nudge',
    topic: 'updates',
  },
  {
    id: 'dark',
    name: 'Dark mode email',
    status: 'off',
    steps: [...recipes.dark],
    entry: 'Anyone who has used your app for a week',
    exit: leaves,
    stopsFor: ['pays', 'replies'],
    source: { kind: 'event', event: 'week_active', connected: false },
    finished: 0,
    replied: 0,
    sent: 0,
    people: [],
    holds: 0,
    topic: 'updates',
  },
];

/** The people whose trial ended today, and which of them a new trial flow may email. */
export const trialToday = trialMatches.map((name) => byName(name)).filter((p) => p !== undefined);
export const trialMatching = trialToday.filter((p) => agreesTo(p, 'updates'));

/** The templates a new flow can start from, and how many people match each today. */
export const starters = [
  {
    id: 'welcome',
    label: 'Welcome new people',
    preview: 'When someone joins, a welcome, and tell me if they reply.',
    // Only people who sign up from now on get a welcome, so nobody matches before it is on.
    matches: 0,
  },
  {
    id: 'receipt',
    label: 'Receipt for every paid order',
    preview: 'When your product says an order was paid, send the receipt.',
    matches: 0,
  },
  {
    id: 'trial',
    label: 'Follow up after a trial ends',
    preview: 'Two days after a trial ends, an email to pick a plan; tell me when they reply.',
    // Checked against consent: only those who agreed to product updates.
    matches: trialMatching.length,
  },
];

/** Her sentence, which the sample AI can turn into steps. */
export const sentenceSample =
  "When someone's trial ends without paying, email them twice, then tell me.";

/** How many people match a sentence about a trial today, and may be emailed. */
export const SENTENCE_MATCHES = trialMatching.length;

/**
 * What a sentence about a trial becomes. "Email them twice" is two sends with a wait between, each
 * its own email, worded for after the trial ended. Each send step's template is where she picks.
 */
export const sentenceRecipe = (): StepRec[] => [
  when('A trial ends without paying'),
  send('Send the first email', 'trial-nudge', 'hello@lumennotes.example'),
  wait('Wait two days', '2d'),
  { ...send('Send the second email', 'trial-follow-up', 'hello@lumennotes.example'), id: 'mail-2' },
  tell('Tell me'),
];
