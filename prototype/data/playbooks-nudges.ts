/**
 * The nudges (C-037): two playbooks started by her product's events, each a row in the playbook
 * list and a page on the frame, turned on as flows (C-065): a trial that ended without paying, and
 * someone who signed up and hasn't made a first note. Sample content, in English, as her flows are.
 */
import type { FlowRec } from './flow-types.ts';
import { empty, fromNow, mail, send, tellEnd } from './playbook-steps.ts';
import type { PlaybookRec } from './playbooks.ts';

/** Her product's event that says someone made a first note: not sent by her app yet. */
export const FIRST_THING_EVENT = 'note_created';

/** C-037: a trial that ended without paying gets two emails, then she is told who didn't pay. */
export const trialEndingPlaybook: PlaybookRec = {
  id: 'trial-ending',
  icon: 'clock',
  name: 'Trial ended: two emails',
  line: 'Two emails when a trial ends unpaid, then tells you who didn’t pay.',
  steps: [
    {
      id: 'when',
      kind: 'when',
      title: 'A trial ends without paying',
      detail: 'From the Lumen Notes app · from now on',
    },
    mail(
      'mail',
      'Your trial has ended',
      'Hi {first name}, your {plan name} trial has ended. Your notes are all still here: pick a plan and carry on where you left off. Reply if you want a hand choosing.\n\nMaya',
    ),
    { id: 'wait', kind: 'do', title: 'Wait two days' },
    { id: 'paid', kind: 'decide', title: 'Paid or replied since? They stop here' },
    // C-033's "Trial ending: a month off", folded in as a pick (PLAY-06): an offer needs a yes to offers.
    {
      id: 'offer',
      kind: 'decide',
      title: 'What the second email offers',
      options: [
        { id: 'none', label: 'No offer: it asks what got in the way' },
        { id: 'month', label: 'A month off, to those who agreed to offers' },
      ],
      chosen: 'none',
    },
    mail(
      'mail-2',
      'Still thinking it over?',
      'Hi {first name}, your trial ended a few days ago. If something got in the way, reply and tell me. I read every reply myself.\n\nMaya',
    ),
    {
      id: 'tell',
      kind: 'do',
      title: 'Tell me who still hasn’t paid',
      detail: 'A note on Home',
    },
  ],
  reach: {
    who: 'Anyone whose trial ends without paying from now on and agreed to product updates, once each: never again, even if a trial ends twice. Nobody who asked you to stop.',
    short: 'Trials that end from now on',
  },
  reachBy: {
    month: {
      who: 'Anyone whose trial ends without paying from now on and agreed to product updates, once each; the second email, with a month off, only to those who agreed to offers too. Nobody who asked you to stop.',
      short: 'Trials that end from now on',
    },
  },
  needsBy: { month: 'consent' },
  words:
    'From your two trial emails (Trial ended, Trial follow-up) and your prices. In your Lumen Notes email layout, signed by Maya.',
  flow: {
    ...empty,
    steps: [
      { id: 'when', kind: 'when', text: 'A trial ends without paying' },
      send('mail', 'Send the Trial ended email', 'trial-nudge'),
      { id: 'wait', kind: 'do', act: 'wait', text: 'Wait two days', wait: '2d' },
      { id: 'paid', kind: 'decide', text: 'Paid or replied since? They stop here' },
      { id: 'offer', kind: 'decide', text: 'What the second email offers' },
      send('mail-2', 'Send the Trial follow-up email', 'trial-follow-up'),
      tellEnd('Tell me who still hasn’t paid'),
    ],
    entry: 'Anyone whose trial ends without paying, from now on',
    exit: 'Stops for anyone who pays or replies; once each, never again',
    stopsFor: ['pays', 'replies'],
    source: { kind: 'event', event: 'trial_ended', connected: true },
    template: 'trial-nudge',
    topic: 'updates',
  },
};

/** C-037: someone who signed up and hasn't made a first note gets two nudges, then she is told. */
export const onboardingPlaybook: PlaybookRec = {
  id: 'onboarding',
  icon: 'footprints',
  name: 'Onboarding nudges',
  line: 'Nudges sign-ups who haven’t made a first note, then tells you who.',
  steps: [
    { id: 'when', kind: 'when', title: 'Someone signs up in your app', detail: fromNow },
    { id: 'wait', kind: 'do', title: 'Wait one day' },
    { id: 'first', kind: 'decide', title: 'Made a first note? They stop here' },
    mail(
      'mail',
      'Your first note takes ten seconds',
      'Hi {first name}, you signed up for Lumen Notes yesterday. Write one note, anything at all, then ask it a question: that is the moment it clicks.\n\nMaya',
    ),
    { id: 'wait-2', kind: 'do', title: 'Wait three days' },
    mail(
      'mail-2',
      'Want a hand getting started?',
      'Hi {first name}, I noticed you haven’t written a note yet. If something got in the way, reply and tell me. I read every one.\n\nMaya',
    ),
    { id: 'tell', kind: 'do', title: 'Tell me who still hasn’t started', detail: 'A note on Home' },
  ],
  reach: {
    who: 'Anyone who signs up in your app from now on, agreed to product updates and hasn’t made a first note. Once each. Nobody who asked you to stop.',
    short: 'Sign-ups from now on who haven’t started',
  },
  words:
    'From your website and the question new people ask most (“Where are my notes kept?”). In your Lumen Notes email layout, signed by Maya.',
  // Day 1 and day 4, only to those who haven't made a first note.
  signUpDays: [1, 4],
  flow: {
    ...empty,
    steps: [
      { id: 'when', kind: 'when', text: 'Someone signs up in your app' },
      { id: 'wait', kind: 'do', act: 'wait', text: 'Wait one day', wait: '1d' },
      { id: 'first', kind: 'decide', text: 'Made a first note? They stop here' },
      send('mail', 'Send the First note email'),
      { id: 'wait-2', kind: 'do', act: 'wait', text: 'Wait three days', wait: '3d' },
      send('mail-2', 'Send the Getting started email'),
      tellEnd('Tell me who still hasn’t started'),
    ],
    entry: 'Anyone who signs up in your app from now on',
    exit: 'Stops for anyone who makes a first note or replies; once each',
    stopsFor: ['replies'],
    source: { kind: 'event', event: 'signed_up', connected: true },
    topic: 'updates',
  },
};

/** The nudges, in the order the list shows them. */
export const nudgePlaybooks: readonly PlaybookRec[] = [trialEndingPlaybook, onboardingPlaybook];

/** What the nudges did in their first week, from the sample events (no clock). */
export type NudgeWeek = Pick<FlowRec, 'sent' | 'replied' | 'finished'> & {
  /** Who got in, who did the thing and left, and who she is told about at the end. */
  in: number;
  did: number;
  told: number;
};

export const NUDGE_WEEK: Record<'trial-ending' | 'onboarding', NudgeWeek> = {
  // 9 trials ended; 3 paid after the first email; 5 got the second; 1 replied; 5 she is told about.
  'trial-ending': { in: 9, did: 3, sent: 14, replied: 1, finished: 9, told: 5 },
  // 22 signed up; 15 made a first note before the nudge or after it; 11 nudges; 4 she is told about.
  onboarding: { in: 22, did: 15, sent: 11, replied: 2, finished: 18, told: 4 },
};
