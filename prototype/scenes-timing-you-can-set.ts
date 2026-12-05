// Timing you can set (C-138): Maya's onboarding flow waits up to 5 days for her product's
// `setup_done`, Decide ends it for anyone who did it while waiting, and the rest get the nudge at
// 9:00 AM their time on a weekday. The wait's sheet has three kinds (a while, until a time their
// time, until they do something), a wait past a year says so and isn't kept, the recipe reads the
// timing back, one line under the start sums up when it stops, and "Stop when…" sits under the
// recipe on every flow and playbook. A run it stopped says why in a word. Add a step offers a
// wait and a decide as well as a step that tells her, each set in its own sheet (C-144). Each
// scene is the onboarding flow played through the store (`timing-scene-props.ts`). Sample text.
import { ONBOARDING } from './data/timing.ts';
import { one, type Scene } from './scene-kit.ts';
import { flowScene, newScene, onboarding, peopleScene } from './timing-scene-props.ts';

const K = 'timing-you-can-set';
const T = 'Timing you can set';
const desktop = (scene: Scene): Scene => ({ ...scene, frame: 'desktop' }) as Scene;
const step = (id: string) => ({ type: 'flows-step', step: id }) as const;
const wait = (patch: object) => ({ type: 'flows-wait', step: 'morning', patch }) as const;

export const timingScenes: Scene[] = [
  one(K, `${T} · her onboarding flow reads its timing back`, 'ShellFlowView', {
    ...flowScene(onboarding()),
  }),
  one(`${K}-wait-event`, `${T} · wait until they do something`, 'ShellFlowView', {
    ...flowScene(onboarding(step('wait'))),
  }),
  one(`${K}-decide`, `${T} · Decide: they did it while waiting`, 'ShellFlowView', {
    ...flowScene(onboarding(step('did'))),
  }),
  one(`${K}-wait-time`, `${T} · wait until a time, their time`, 'ShellFlowView', {
    ...flowScene(onboarding(step('morning'))),
  }),
  one(`${K}-wait-while`, `${T} · wait a while`, 'ShellFlowView', {
    ...flowScene(onboarding(step('morning'), wait({ kind: 'while', amount: 3, unit: 'hours' }))),
  }),
  one(`${K}-too-long`, `${T} · a wait past a year says so, and Done waits`, 'ShellFlowView', {
    ...flowScene(onboarding(step('morning'), wait({ kind: 'while', amount: 400, unit: 'days' }))),
  }),
  one(`${K}-stops`, `${T} · Stop when…, an event added`, 'ShellFlowView', {
    ...flowScene(
      onboarding(
        { type: 'flows-stop-add', flow: ONBOARDING, event: 'note_created' },
        { type: 'flows-stop-adding', flow: ONBOARDING },
      ),
    ),
  }),
  one(`${K}-add`, `${T} · Add a step offers a wait and a decide`, 'ShellFlowView', {
    ...flowScene(onboarding({ type: 'flows-adding', on: true })),
  }),
  one(`${K}-add-decide`, `${T} · a Decide added at the end, its sheet open`, 'ShellFlowView', {
    ...flowScene(onboarding({ type: 'flows-add', act: 'decide' })),
  }),
  one(`${K}-people`, `${T} · who it stopped for, and why`, 'ShellFlowPeopleView', {
    ...peopleScene(onboarding()),
  }),
  desktop(
    one(`${K}-desk`, `${T} · computer, the wait’s sheet beside the flows`, 'ShellFlowView', {
      ...flowScene(onboarding(step('wait'))),
    }),
  ),
  one(`${K}-new`, `${T} · a new flow with the same timing`, 'ShellFlowNewView', newScene()),
];

const s = (scene: string, caption: string) => ({ scene: `${K}${scene}`, caption });

/** The story, from her onboarding flow to the welcome series' rule. */
export const timingFlows = [
  {
    key: K,
    title: 'Timing you can set',
    steps: [
      s(
        '',
        'Maya’s onboarding flow, read back in plain words: wait up to 5 days for setup_done, decide, then the nudge at 9:00 AM their time on a weekday. Under its start, one line: it stops when they reply or pay.',
      ),
      s(
        '-wait-event',
        'She waits up to 5 days for them to finish setup: setup_done, from her product’s last events.',
      ),
      s(
        '-decide',
        'Decide: did they do setup_done while waiting? Anyone who did ends here, so only the rest get the nudge.',
      ),
      s('-wait-time', 'The rest get it at 9:00 AM their own time, on a weekday.'),
      s('-wait-while', 'Or a plain while: 3 hours.'),
      s(
        '-too-long',
        'A wait past a year says so and what fits; Done waits, and the recipe keeps the last wait that fit.',
      ),
      s(
        '-stops',
        'Stop when they reply is on, and order_paid stops it too; she adds note_created.',
      ),
      s('-add', 'Add a step offers a wait, a decide, or a step that tells her.'),
      s(
        '-add-decide',
        'She adds a Decide at the end. No wait before it waits for something, so it checks the last email; its own sheet is open to set it.',
      ),
      s(
        '-people',
        'Dana replied and Theo paid, so it stopped for them; Priya finished setup while waiting. Each count opens its names, and each stop says why in a word.',
      ),
      s('-desk', 'On a computer, the same sheet beside her flows.'),
      s('-new', 'A new flow sets the same timing and stop rules before it is made.'),
      {
        scene: 'welcome-series-running',
        caption:
          'The welcome series shows the same rule: it stops when they reply, and its last step says a reply both stops it and puts a note on Home. It is on, so a change reaches the people in it from their next step.',
      },
      {
        scene: 'trial-week',
        caption:
          'The trial nudge stops when they reply or pay, by its rules alone: no step repeats them.',
      },
    ],
  },
];
