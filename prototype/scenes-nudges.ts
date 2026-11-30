// The trial and onboarding nudges (C-037), J4 in Maya's workspace: the trial nudge set up, taking
// over her older trial flow, with a month off picked (it needs a yes to offers, PLAY-06), on, a week on with who paid and who she is told about, turned off with
// the people in it waiting where they are, waiting on a pause or the balance, Sam's view; and the
// onboarding nudge, which waits for her app to send the event for a person's first note, ready
// once it does, and a week on. Made from the named states (`seeds-founders.ts`). Sample text.

import type { Scene } from './scene-kit.ts';
import { frameScene } from './scenes-founders-kit.ts';

export const nudgeScenes: Scene[] = [
  frameScene('trial-and-onboarding-nudges', 'Trial nudge · set up, taking over', 'nudge-trial'),
  // PLAY-06: "Trial ending: a month off" folded in, as a pick for the second email.
  frameScene(
    'trial-month-off',
    'Trial nudge · a month off picked: needs a yes',
    'nudge-trial-month',
  ),
  frameScene(
    'trial-month-off-desktop',
    'Trial nudge · computer, a month off picked',
    'nudge-trial-month',
    { frame: 'desktop' },
  ),
  frameScene('trial-on', 'Trial nudge · just on', 'nudge-trial-on'),
  frameScene('trial-week', 'Trial nudge · a week on', 'nudge-trial-week'),
  frameScene('trial-off', 'Trial nudge · off', 'nudge-trial-off'),
  frameScene('trial-paused', 'Trial nudge · sending is paused', 'nudge-trial-paused'),
  frameScene('trial-empty', 'Trial nudge · waiting on the balance', 'nudge-trial-empty'),
  frameScene(
    'trial-teammate',
    'Trial nudge · Sam’s view, on an empty balance',
    'nudge-trial-teammate',
  ),
  frameScene('trial-error', 'Trial nudge · didn’t load', 'nudge-trial-week', {
    extra: { load: 'error' },
  }),
  frameScene('trial-offline', 'Trial nudge · offline', 'nudge-trial-week', { net: 'offline' }),
  frameScene('trial-desktop', 'Trial nudge · computer, a week on', 'nudge-trial-week', {
    frame: 'desktop',
  }),
  frameScene('onboarding-needs-event', 'Onboarding nudge · waits for an event', 'nudge-onboarding'),
  frameScene('onboarding-ready', 'Onboarding nudge · ready', 'nudge-onboarding-ready'),
  frameScene('onboarding-week', 'Onboarding nudge · a week on', 'nudge-onboarding-week'),
  frameScene('onboarding-desktop', 'Onboarding nudge · computer', 'nudge-onboarding', {
    frame: 'desktop',
  }),
];

const step = (scene: string, caption: string) => ({ scene, caption });

export const nudgeFlows = [
  {
    key: 'nudges-flow',
    title: 'Turn on the trial and onboarding nudges',
    steps: [
      step(
        'trial-and-onboarding-nudges',
        'The trial nudge: an email, a second if they don’t pay, then she is told.',
      ),
      step('trial-month-off', 'A month off in the second email needs a yes to offers first.'),
      step('trial-on', 'On: it takes over her older trial flow, which goes off.'),
      step('trial-week', 'A week on: who paid, who replied, what it cost.'),
      step('trial-empty', 'An empty balance: the next emails wait, and it says so.'),
      step('trial-off', 'Off: the people in it wait where they are.'),
      step('onboarding-needs-event', 'Onboarding needs her app to say when a first note is made.'),
      step('onboarding-ready', 'Once it does, it can go on.'),
      step('onboarding-week', 'A week on: who made a first note after a nudge.'),
    ],
  },
];
