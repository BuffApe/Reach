// Ready-made playbooks (C-033), J4 steps 1 and 4 in Maya's workspace: Reaches with its Playbooks
// row, the list of seven ready to turn on, the welcome series' third email (the first-week check-in,
// folded in by PLAY-06) read whole, the series running a week on in the list and on Home, one shared
// by a link, one from a sentence and one whose sentence Reach can't read, and one for after the
// first release. On a phone, and on a tablet and a computer as the desk. The frame's other states
// are the welcome series' own scenes now (`scenes-welcome.ts`), and its "can't turn on yet" is Trial
// ended's month off (`scenes-nudges.ts`): the flow below steps through them. Sample text, in English.

import {
  playbookSentence,
  sentencePlaybook,
  shared,
  triggers,
  unreadableSentence,
} from './data/playbooks-own.ts';
import { one, type Scene, tap, type ViewName, withStates } from './scene-kit.ts';
import {
  detail,
  homeProps,
  laterProps,
  list,
  listOn,
  reachesProps,
} from './scenes-playbooks-parts.ts';
import { playbookScene } from './scenes-starters.ts';
import { seed } from './seeds.ts';

type Frame = 'tablet' | 'desktop';

const sentenceBox = {
  label: 'Say what should happen',
  hint: 'For example: when a trial ends, email them twice, then tell me.',
  value: playbookSentence,
  onChange: tap,
  buttonLabel: 'Make the steps',
  onSubmit: tap,
};
const sentenceNew = {
  ...detail(sentencePlaybook),
  name: 'Say it in a sentence',
  line: 'Say what should happen. Reach shows it back as steps for you to check.',
  summary: undefined,
  steps: [],
};
const sharedName = 'Copy a playbook someone shared';

const framed = (f: Frame, key: string, title: string, view: ViewName, props: object): Scene =>
  ({ ...one(key, title, view, props as Record<string, unknown>), frame: f }) as Scene;

export const playbookScenes: Scene[] = [
  ...withStates(
    'playbook-frame',
    'Playbooks · running, seven ready and later',
    'ShellPlaybooksView',
    list,
  ),
  one('playbook-frame-reaches', 'Reaches · its Playbooks row', 'ShellSendView', reachesProps),
  playbookScene(
    'playbook-frame-email',
    'Playbook · the welcome series’ third email, the first-week check-in, whole',
    seed('playbook-email'),
  ),
  one(
    'playbook-frame-list-on',
    'Playbooks · the welcome series running',
    'ShellPlaybooksView',
    listOn,
  ),
  one('playbook-frame-home', 'Home · the welcome series’ numbers', 'ShellHomeView', homeProps),
  one('playbook-frame-link', 'Playbook · the link someone shared', 'ShellPlaybookView', {
    ...detail(shared.playbook),
    name: sharedName,
    line: '',
    summary: undefined,
    steps: [],
    link: { value: shared.link, onChange: tap },
  }),
  one('playbook-frame-shared', 'Playbook · copied from another founder', 'ShellPlaybookView', {
    ...detail(shared.playbook),
    shared: {
      by: shared.by,
      title: `From ${shared.by}'s playbook at ${shared.business}, made to fit your business`,
      changes: shared.changes,
    },
  }),
  one('playbook-frame-sentence-new', 'Playbook · say it in a sentence', 'ShellPlaybookView', {
    ...sentenceNew,
    sentence: { ...sentenceBox, value: '' },
  }),
  one('playbook-frame-sentence', 'Playbook · from a sentence, to check', 'ShellPlaybookView', {
    ...detail(sentencePlaybook),
    sentence: sentenceBox,
    fromSentence: true,
  }),
  one('playbook-frame-trigger', "Playbook · a sentence it can't read", 'ShellPlaybookView', {
    ...sentenceNew,
    sentence: { ...sentenceBox, value: unreadableSentence },
    triggers: { options: triggers.map((t) => ({ id: t.id, label: t.title })), onPick: tap },
  }),
  one(
    'playbook-frame-later',
    'Playbook · after the first release',
    'ShellPlaybookView',
    laterProps,
  ),
  framed(
    'tablet',
    'playbook-frame-tablet',
    'Playbooks · tablet, the desk',
    'ShellPlaybooksView',
    list,
  ),
  playbookScene(
    'playbook-frame-tablet-ready',
    'Playbook · tablet, the welcome series beside the list',
    seed('playbook-ready'),
    'tablet',
  ),
  framed(
    'tablet',
    'playbook-frame-tablet-home',
    'Home · tablet, numbers',
    'ShellHomeView',
    homeProps,
  ),
  framed(
    'desktop',
    'playbook-frame-desktop',
    'Playbooks · computer, the desk',
    'ShellPlaybooksView',
    listOn,
  ),
  framed(
    'desktop',
    'playbook-frame-desktop-home',
    'Home · computer, numbers',
    'ShellHomeView',
    homeProps,
  ),
];

const step = (scene: string, caption: string) => ({
  scene: scene.startsWith('-') ? `playbook-frame${scene}` : scene,
  caption,
});

export const playbookFlows = [
  {
    key: 'playbook-frame-flow',
    title: 'Turn on a ready-made playbook',
    steps: [
      step('-reaches', 'Reaches has a row for Playbooks: two on, and more ready.'),
      step(
        'playbook-frame',
        'What is running, the seven ready, and what comes later, each in a line.',
      ),
      step(
        'welcome-series',
        'Its recipe, its words from her site, and one line of who, cost and checks.',
      ),
      step(
        '-email',
        'Its third email, the first-week check-in, whole: hers to change before it goes.',
      ),
      step('welcome-series-on', 'Turned on: the switch says so once, and its steps now only read.'),
      step('welcome-series-running', 'A week on: sent, replied, skipped and stopped.'),
      step('-home', 'The same numbers on Home, and who replied.'),
      step('welcome-series-off', 'Turned off: nobody new gets in.'),
      step('-link', 'A link another founder sent: Reach asks for it first.'),
      step('-shared', 'His playbook, made to fit her business, with his face on the note.'),
      step('-sentence', 'One from a sentence, to check step by step.'),
      step('-trigger', "A sentence it can't read: it asks what starts it."),
      step('trial-month-off', "A month off she can't send yet says what is missing."),
      step('-later', 'One for a shop or a clinic: after the first release, priced as texts.'),
      step('welcome-series-desktop', 'On a computer, the desk: the list beside the playbook.'),
    ],
  },
];
