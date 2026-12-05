/**
 * Timing you can set (C-138): Maya's onboarding flow, which waits up to 5 days for her product's
 * `setup_done`, ends for anyone who did it while waiting, and nudges the rest at 9 AM their time on
 * a weekday; it stops for anyone who replies. Her product's last events, and the stop rules each
 * flow and playbook starts with. Made up, never real; the people are her sample roster's.
 */
import type { WaitTiming } from '../../apps/app/src/screens/flow-timing.ts';
import type { FlowRec, StepRec } from './flow-types.ts';

/** Her product's last events, newest first: what a wait or a stop rule can name. */
export const RECENT_EVENTS = [
  'setup_done',
  'note_created',
  'order_paid',
  'upgraded',
  'trial_ended',
] as const;

/** A wait's timing, from what the sample flows kept before C-138 (`1d`, `2d`, `3d`, `1w`, `2w`). */
export function timingFrom(wait = '1d'): WaitTiming {
  const n = Number.parseInt(wait, 10) || 1;
  return {
    kind: 'while',
    amount: n,
    unit: wait.endsWith('w') ? 'weeks' : 'days',
    at: '09:00',
    weekdays: false,
    event: '',
  };
}

const upTo: WaitTiming = {
  kind: 'event',
  amount: 5,
  unit: 'days',
  at: '09:00',
  weekdays: false,
  event: 'setup_done',
};
const morning: WaitTiming = { ...upTo, kind: 'time', amount: 1, weekdays: true, event: '' };

export const ONBOARDING = 'finish-setup';

/** Her onboarding flow's steps: wait for setup, decide, wait for the morning, the nudge. */
export const onboardingSteps = (): StepRec[] => [
  {
    id: 'when',
    kind: 'when',
    text: 'Someone signs up in your app',
    detail: 'Your product tells us',
  },
  { id: 'wait', kind: 'do', act: 'wait', text: 'Wait for setup', timing: upTo },
  { id: 'did', kind: 'decide', text: 'Did they finish setup', check: 'waited', chosen: 'end' },
  { id: 'morning', kind: 'do', act: 'wait', text: 'Wait for the morning', timing: morning },
  {
    id: 'mail',
    kind: 'do',
    act: 'send',
    text: 'Send the setup nudge',
    line: 'hello@lumennotes.example',
  },
];

/**
 * Her onboarding flow, a week on. Priya did `setup_done` while waiting and ended at Decide; Dana
 * replied to the nudge and it stopped for her; Theo paid (`order_paid`, one of its stop rules); Leo
 * waits for Monday, 9 AM his time.
 */
export const onboardingFlow = (): FlowRec => ({
  id: ONBOARDING,
  name: 'Help new people finish setup',
  status: 'running',
  steps: onboardingSteps(),
  entry: 'Anyone who signs up in your app from now on',
  exit: 'Stops when they reply, pay or unsubscribe',
  stopsFor: ['replies'],
  source: { kind: 'event', event: 'signed_up', agoMinutes: 12, connected: true },
  finished: 6,
  replied: 1,
  sent: 7,
  people: [
    {
      id: 'p1',
      name: 'Leo Marsh',
      state: 'waiting',
      entered: '2026-11-25T16:40:00Z',
      at: '2026-11-30T09:00:00',
    },
    {
      id: 'p2',
      name: 'Dana Kim',
      state: 'left',
      why: 'replied',
      entered: '2026-11-19T15:05:00Z',
      left: '2026-11-25T14:12:00Z',
    },
    {
      id: 'p3',
      name: 'Priya Nair',
      state: 'left',
      why: 'waited',
      event: 'setup_done',
      entered: '2026-11-20T18:30:00Z',
      left: '2026-11-22T17:02:00Z',
    },
    {
      id: 'p4',
      name: 'Theo Park',
      state: 'left',
      why: 'event',
      event: 'order_paid',
      entered: '2026-11-21T13:15:00Z',
      left: '2026-11-24T19:48:00Z',
    },
  ],
  holds: 0,
  topic: 'updates',
});

export interface StopRules {
  reply: boolean;
  events: string[];
}

/** A wait she is setting that can't be kept yet (empty, or past a year), by its step (C-138). */
export interface WaitDraft {
  step: string;
  timing: WaitTiming;
}

/** Each flow's stop rules once she changed them, by flow id (`new` for one not made yet). */
export interface Stops {
  rules: Record<string, StopRules>;
  /** The flow whose list of events to add is showing. */
  adding: string;
}

/** The stop rules her onboarding flow has: someone who pays is set up, so it stops for them too. */
export const FLOW_STOPS: Record<string, StopRules> = {
  [ONBOARDING]: { reply: true, events: ['order_paid'] },
};

/** The stop rules a playbook starts with: the welcome series now stops on a reply (C-034). */
export const PLAYBOOK_STOPS: Record<string, StopRules> = {
  welcome: { reply: true, events: [] },
  'trial-ending': { reply: true, events: ['order_paid'] },
  onboarding: { reply: true, events: ['note_created'] },
};
