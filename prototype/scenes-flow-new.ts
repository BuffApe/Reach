// A new flow (C-068): from a template or a sentence, the recipe she checks with steps that open in
// place, and who it would include today, by name, with what turning it on costs. Sample text, in English.
import { formatDate } from '@buffcore/i18n';
import { sentBy } from './data/facts.ts';
import { type FlowPerson, trialMatching, trialToday } from './data/flows.ts';
import { moreNames } from './data/more-people.ts';
import { sampleNow } from './flow-now.ts';
import { one, type Scene, shell, tap, withStates } from './scene-kit.ts';
import {
  endedSend,
  followSend,
  matchesBody,
  reachedGroup,
  sendOpen,
  step,
  tells,
  todayFor,
  waits,
  welcomeSend,
  withOpen,
} from './scenes-flow-parts.ts';

/**
 * The sentence's recipe: "email them twice" is two different emails with a wait between, each
 * worded for after the trial ended. Each send step's template is the one place she picks.
 */
const recipe = () => [
  step('when', 'when', 'A trial ends without paying'),
  step('mail', 'do', 'Send the first email', endedSend, { canPreview: true }),
  step('wait', 'do', 'Wait two days', waits),
  step('mail-2', 'do', 'Send the second email', followSend, { canPreview: true }),
  step('tell', 'do', 'Tell me', tells),
];
const sentence = "When someone's trial ends without paying, email them twice, then tell me.";
const starters = [
  {
    id: 'welcome',
    label: 'Welcome new people',
    preview: 'When someone joins, a welcome, and tell me if they reply.',
  },
  {
    id: 'receipt',
    label: 'Receipt for every paid order',
    preview: 'When your product says an order was paid, send the receipt.',
  },
  {
    id: 'trial',
    label: 'Follow up after a trial ends',
    preview: 'Two days after a trial ends, an email to pick a plan; tell me when they reply.',
  },
];
const fresh = {
  ...shell,
  onAdd: tap,
  onStep: tap,
  onCloseStep: tap,
  onMove: tap,
  onRemove: tap,
  onUndo: tap,
  onDismissRemoved: tap,
  templates: starters,
  selected: null,
  sentence: '',
  origin: 'none',
  steps: [],
  onSelect: tap,
  onSentence: tap,
  onMake: tap,
  onConfirm: tap,
};
const match = (n: number, who: string, all: readonly string[]) => ({
  text:
    n === 0
      ? 'Nobody matches today'
      : n === 1
        ? `${n} person matches today`
        : `${n} people match today`,
  who,
  body: matchesBody(n),
  names: all.slice(0, 5),
  more: n > 5 ? `and ${n - 5} more` : undefined,
  rest: all.slice(5, n),
});
/** Today's trial-enders who agreed to product updates; the others are skipped, by name. */
const matching = trialMatching.map((p) => p.name);
const skippedToday = trialToday.filter((p) => !trialMatching.includes(p)).map((p) => p.name);
const trialMatch = match(matching.length, 'Anyone whose trial ends without paying', matching);
const trialAudience = todayFor(matching.length, skippedToday);
/**
 * Her flows as they stand, each "stops for" rule applied: Ana paid 25 minutes after her trial
 * ended, so she left the trial flow; the rest wait or are held.
 */
const trial = sampleNow('trial');
const welcome = sampleNow('welcome');
const inIt = trial.people.filter((x) => x.state === 'waiting' || x.state === 'held');
/** The sample's own flow of the same kind is on, so a new one warns before both send. */
const already = (name: string, now: number) => ({
  duplicate: { name, off: false, now },
  onDuplicateOff: tap,
});
const fromSentence = {
  ...fresh,
  sentence,
  origin: 'sentence',
  matches: trialMatch,
  audience: trialAudience,
  ...already(trial.name, inIt.length),
};

/** Who finished or replied, by name; the count opens the rest, as the live screen does. */
const group = (id: string, title: string, names: string[], total: number, from: number) => ({
  id,
  title,
  names,
  more: `and ${total - names.length} more`,
  rest: moreNames(total - names.length, names, from),
});
const whereOf = (x: FlowPerson): string => {
  if (x.state === 'held') return `Held · no ${trial.holdVar ?? ''} yet, so the email waits`;
  const at = new Date(x.at ?? '');
  const day = new Intl.DateTimeFormat('en-US', { weekday: 'long' }).format(at);
  const time = new Intl.DateTimeFormat('en-US', { timeStyle: 'short' }).format(at);
  return `Waiting · the email goes ${day} at ${time} their time`;
};
const LEFT: Record<string, string> = {
  paid: 'Paid on {date}',
  replied: 'Replied on {date}',
  stopped: 'Asked us to stop on {date}',
};
/** Who left early, each with why under the name (SEND-08). */
const gone = trial.people.filter((x) => x.state === 'left');
const leftNames = gone.map((x) => x.name);
const leftWhy = gone.map((x) =>
  (LEFT[x.why ?? 'replied'] ?? '').replace(
    '{date}',
    formatDate('en-US', x.left ?? x.entered, { dateStyle: 'medium' }),
  ),
);
const repliedNames = trial.people.filter((x) => x.state === 'replied').map((x) => x.name);
const people = {
  ...shell,
  name: trial.name,
  counts: `In it now ${inIt.length} · Finished ${trial.finished} · Replied ${trial.replied}`,
  rows: inIt.map((x) => ({ id: x.id, name: x.name, where: whereOf(x) })),
  groups: [
    reachedGroup('trial'),
    group('replied', 'Replied', repliedNames, trial.replied, 200),
    { id: 'left', title: 'Left early', names: leftNames, notes: leftWhy, rest: [] },
  ],
};

export const flowNewScenes: Scene[] = [
  one('flow-people', 'Who is in a flow', 'ShellFlowPeopleView', people),
  one('flow-people-none', 'Who is in a flow · nobody', 'ShellFlowPeopleView', {
    ...people,
    name: welcome.name,
    counts: `In it now 0 · Finished ${sentBy('welcome')} · Replied ${welcome.replied}`,
    rows: [],
    // Only people who signed up in her app: nobody she imported gets the welcome.
    groups: [
      reachedGroup('welcome'),
      group('replied', 'Replied', ['Jamal Reid'], welcome.replied, 200),
    ],
  }),
  one('flow-editing', 'New flow · a step’s sheet', 'ShellFlowNewView', {
    ...fromSentence,
    editing: 'mail',
    steps: withOpen(recipe(), 'mail', { settings: sendOpen('trial-nudge') }),
  }),
  ...withStates('flow-new', 'New flow · where to start', 'ShellFlowNewView', fresh),
  one('flow-new-sentence', 'New flow · from a sentence', 'ShellFlowNewView', {
    ...fromSentence,
    steps: recipe(),
  }),
  one('flow-new-chosen', 'New flow · the second email’s sheet', 'ShellFlowNewView', {
    ...fromSentence,
    editing: 'mail-2',
    steps: withOpen(recipe(), 'mail-2', { settings: sendOpen('trial-follow-up') }),
  }),
  one('flow-new-matches', 'New flow · nobody matches today', 'ShellFlowNewView', {
    ...fresh,
    selected: 'receipt',
    origin: 'template',
    steps: [
      step('when', 'when', 'Your product says an order was paid', {
        detail: 'Your product tells us',
      }),
      step(
        'mail',
        'do',
        'Send the Receipt',
        { detail: 'From billing@lumennotes.example' },
        { canPreview: true },
      ),
    ],
    matches: match(0, 'Anyone who pays for an order', []),
    ...already('Receipt for every paid order', 0),
  }),
  one('flow-new-cannot', "New flow · a sentence it couldn't read", 'ShellFlowNewView', {
    ...fresh,
    sentence: 'Make my customers love me.',
    origin: 'cannot',
  }),
  one('flow-new-template', 'New flow · from a template', 'ShellFlowNewView', {
    ...fresh,
    selected: 'welcome',
    origin: 'template',
    steps: [
      step('when', 'when', 'Someone joins your list'),
      step('mail', 'do', 'Send the Welcome email', welcomeSend, { canPreview: true }),
      step('tell', 'do', 'Tell me if they reply', tells),
    ],
    matches: match(0, 'Anyone who signs up from now on', []),
    ...already('Welcome new people', 0),
  }),
  one('flow-new-duplicate-off', 'New flow · she turned the old one off', 'ShellFlowNewView', {
    ...fromSentence,
    steps: recipe(),
    duplicate: { name: trial.name, off: true, now: inIt.length },
  }),
];
