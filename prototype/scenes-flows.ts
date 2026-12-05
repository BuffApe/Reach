// Flows and their recipes (C-068): what is running, one flow in a playbook's frame with its recipe
// (a step's pencil opens its sheet while it is off), and a new one from a template or a sentence.
// Sample text, in English.
import { perEmail, sentBy } from './data/facts.ts';
import { inItNow, sampleNow } from './flow-now.ts';
import { one, type Scene, shell, tap, withStates } from './scene-kit.ts';
import {
  audienceFor,
  costOf,
  offNote,
  sendLines,
  sendOpen,
  step,
  stopsFor,
  trialSteps,
  waitSheet,
  welcomeSteps,
  withOpen,
} from './scenes-flow-parts.ts';

/** A flow's row: its name over its short recipe, and what it sent at the end, from the sends list. */
const row = (id: string, name: string, recipe: string, state: string) => ({
  id,
  name,
  recipe,
  state,
  end: sentBy(id) > 0 ? `${sentBy(id)} sent` : undefined,
});
export const rows = [
  row(
    'welcome',
    'Welcome new people',
    'Someone joins your list · Send the Welcome email · Tell me if they reply',
    'running',
  ),
  row(
    'receipt',
    'Receipt for every paid order',
    'Your product says an order was paid · Send the Receipt',
    'running',
  ),
  row(
    'thanks',
    'Thank someone who pays',
    'A payment arrives in Stripe · Send the thank-you',
    'running',
  ),
  row(
    'trial',
    'Follow up after a trial ends',
    'A trial ends without paying · Wait two days · Send the Trial ended email · Tell me when they reply',
    'waiting',
  ),
  row(
    'dark',
    'Dark mode email',
    'Someone has used your app for a week · Send the Dark mode email',
    'off',
  ),
];
const list = { ...shell, rows, onOpen: tap, onNew: tap, onTemplates: tap };
/** The flows beside the open one on a tablet or a computer (SEND-13): the desk, as playbooks'. */
const desk = (open: string) => ({ rows, onOpen: tap, onNew: tap, onTemplates: tap, open });

const callbacks = {
  onToggle: tap,
  onSource: tap,
  onPeople: tap,
  onStep: tap,
  onCloseStep: tap,
  onPreview: tap,
  onMove: tap,
  onRemove: tap,
  onUndo: tap,
  onDismissRemoved: tap,
  onAdd: tap,
};
/** The line under a flow's name: who gets in, what an email costs, and that every send is checked. */
const summaryOf = (who: string) =>
  `${who} · about ${perEmail('en-US')} an email · every send checked`;
/** A flow's counts as they stand: who is in it now, finished (from the sends) and replied. */
const countsFor = (id: string) => {
  const f = sampleNow(id);
  return `In it now ${inItNow(f)} · Finished ${sentBy(id)} · Replied ${f.replied}`;
};
const welcome = sampleNow('welcome');
const trialNow = sampleNow('trial');
const flow = {
  ...shell,
  ...callbacks,
  name: 'Welcome new people',
  state: 'running',
  summary: summaryOf('Anyone who signs up from now on'),
  source:
    "From your list: anyone who signs up from now on. People you import don't get the welcome; they already know you.",
  connected: true,
  exit: 'Stops after the welcome, or when they reply',
  counts: countsFor('welcome'),
  cost: costOf(sentBy('welcome')),
  audience: audienceFor('welcome'),
  offNote: offNote(inItNow(welcome)),
  steps: welcomeSteps,
  stops: stopsFor(),
};
const trial = {
  ...flow,
  name: 'Follow up after a trial ends',
  state: 'waiting',
  summary: summaryOf('Anyone whose trial ends without paying'),
  source: 'From your product: when a trial ends, last one 2 hours ago',
  exit: 'Stops for anyone who pays or replies',
  // Ana paid and left; the rest are in it now.
  counts: countsFor('trial'),
  cost: costOf(sentBy('trial')),
  audience: audienceFor('trial'),
  offNote: offNote(inItNow(trialNow)),
  hold: 'Held for Priya, Theo and Leo: no “plan name” for them yet, so nothing goes out with a gap.',
  onFix: tap,
  steps: trialSteps,
  stops: stopsFor(['order_paid']),
};

const framed = (f: 'tablet' | 'desktop', key: string, title: string): Scene =>
  ({
    ...one(key, title, 'ShellFlowView', { ...flow, list: desk('welcome') }),
    frame: f,
  }) as Scene;

export const flowsScenes: Scene[] = [
  ...withStates(
    'flows-and-recipe-screens',
    'Flows · running, waiting and off',
    'ShellFlowsView',
    list,
  ),
  one('flows-none', 'Flows · none yet', 'ShellFlowsView', { ...list, rows: [] }),
  one('flows-few', 'Flows · a few running', 'ShellFlowsView', { ...list, rows: rows.slice(0, 2) }),
  one('flow-running', 'One flow · running', 'ShellFlowView', flow),
  one('flow-receipt', 'One flow · started by her product', 'ShellFlowView', {
    ...flow,
    name: 'Receipt for every paid order',
    summary: summaryOf('Anyone who pays for an order'),
    source: 'From your product: when an order is paid, last one 6 minutes ago',
    exit: 'Stops after the receipt',
    counts: countsFor('receipt'),
    cost: costOf(sentBy('receipt')),
    audience: audienceFor('receipt', true),
    startedBy: 'Your product starts it: the customer gets it when an order is paid.',
    steps: [
      step('when', 'when', 'Your product says an order was paid', {
        detail: 'Your product tells us',
      }),
      step(
        'mail',
        'do',
        'Send the Receipt',
        sendLines(
          'Your receipt from {product}',
          'Hi {first name}, thanks for your order.',
          'billing@lumennotes.example',
        ),
        { canPreview: true },
      ),
    ],
  }),
  one('flow-stripe', 'One flow · from Stripe', 'ShellFlowView', {
    ...flow,
    name: 'Thank someone who pays',
    summary: summaryOf('Anyone who pays you in Stripe'),
    source: 'From Stripe, last one 2 hours ago',
    exit: 'Stops after the thank-you',
    counts: countsFor('thanks'),
    cost: costOf(sentBy('thanks')),
    audience: audienceFor('thanks'),
    steps: [
      step('when', 'when', 'A payment arrives in Stripe'),
      step(
        'mail',
        'do',
        'Send the thank-you',
        sendLines('Thank you, {first name}', 'Hi {first name}, thank you for choosing {product}.'),
        { canPreview: true },
      ),
    ],
  }),
  one('flow-waiting', 'One flow · waiting for her', 'ShellFlowView', trial),
  // Off, a step's pencil opens its sheet: its own settings, then Move up, Move down and Remove.
  one('flow-step-send', 'One flow · off, the send step’s sheet', 'ShellFlowView', {
    ...flow,
    state: 'off',
    editing: 'mail',
    steps: withOpen(welcomeSteps, 'mail', { settings: sendOpen('welcome') }),
  }),
  one('flow-step-wait', 'One flow · off, the wait step’s sheet', 'ShellFlowView', {
    ...trial,
    hold: undefined,
    onFix: undefined,
    state: 'off',
    editing: 'wait',
    steps: withOpen(trialSteps, 'wait', { wait: waitSheet }),
  }),
  one('flow-step-removed', 'One flow · a step removed, Undo in a toast', 'ShellFlowView', {
    ...flow,
    state: 'off',
    edited: true,
    removed: 'Tell me if they reply',
    steps: welcomeSteps.slice(0, 2),
  }),
  one('flow-off', 'One flow · turned off', 'ShellFlowView', {
    ...trial,
    state: 'off',
    hold: undefined,
    onFix: undefined,
  }),
  one('flow-unconnected', "One flow · its events aren't connected", 'ShellFlowView', {
    ...flow,
    name: 'Dark mode email',
    state: 'off',
    connected: false,
    summary: summaryOf('Anyone who has used your app for a week'),
    source: 'Your product has not told us when someone has used your app for a week yet',
    exit: 'Stops for anyone who pays or replies',
    counts: countsFor('dark'),
    cost: costOf(0),
    audience: audienceFor('dark'),
    steps: [
      step('when', 'when', 'Someone has used your app for a week'),
      step(
        'mail',
        'do',
        'Send the Dark mode email',
        sendLines(
          'Dark mode is here',
          'Hi {first name}, you can now switch {product} to dark mode.',
        ),
      ),
    ],
  }),
  framed('tablet', 'tablet-flow', 'One flow · tablet'),
  framed('desktop', 'desktop-flow', 'One flow · desktop'),
  {
    ...one('desktop-flows', 'Flows · desktop, the desk', 'ShellFlowsView', list),
    frame: 'desktop',
  } as Scene,
];

export const flowsFlows = [
  {
    key: 'flows-and-recipes',
    title: 'What is running, who is in it, and a flow from a sentence',
    steps: [
      {
        scene: 'flows-and-recipe-screens',
        caption: 'Running, waiting and off, each a short recipe.',
      },
      {
        scene: 'flow-running',
        caption: 'One flow: what it does, who it is for, who is in it, and what it costs.',
      },
      { scene: 'flow-people', caption: 'See who: each person, the step, and what happens next.' },
      {
        scene: 'flow-step-send',
        caption:
          'Off, a step’s pencil opens its sheet: its template and line, then Move and Remove.',
      },
      { scene: 'flow-new', caption: 'A new one starts from a template or a sentence.' },
      {
        scene: 'flow-new-sentence',
        caption: 'A sentence becomes a recipe she checks, with who matches today.',
      },
      {
        scene: 'flow-new-chosen',
        caption:
          'The second email is its own, a follow-up. Her old trial flow is on, so it warns before both send.',
      },
      {
        scene: 'flow-new-duplicate-off',
        caption:
          'She turns the old one off; the people in it wait. Nothing new runs until she turns this on.',
      },
      { scene: 'flow-new-cannot', caption: "A sentence it can't read says so." },
      {
        scene: 'flow-waiting',
        caption: 'A flow waits because a variable is empty, and names who is held.',
      },
      {
        scene: 'flow-unconnected',
        caption: "A flow whose events aren't connected can't be turned on.",
      },
    ],
  },
];
