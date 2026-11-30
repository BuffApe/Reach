// The welcome series (C-034), /flows/playbooks/welcome: before it is on, with its three emails and
// their timing, what a person costs and the flow it takes over from; its second email open to set
// it up; just turned on; a week on, with each email's numbers and who is next by name, one waiting
// for quiet hours; waiting for money, as Maya and as Sam see it; paused with people partway; one
// that can't turn on without her product's sign-ups; offline, loading and didn't load; on a phone
// and at 1440. Each is a named state played through the store, put into words as the app does.

import type { Scene } from './scene-kit.ts';
import { type Frame, playbookScene, withLooks } from './scenes-starters.ts';
import { seed } from './seeds.ts';

const T = 'Welcome series';
const at = (key: string, title: string, state: Parameters<typeof seed>[0], frame?: Frame) =>
  playbookScene(key, `${T} · ${title}`, seed(state), frame);

export const welcomeScenes: Scene[] = [
  ...withLooks('welcome-series', `${T} · before it is on`, seed('welcome-ready')),
  at('welcome-series-email', 'setting up its second email', 'welcome-email'),
  at('welcome-series-on', 'just turned on', 'welcome-on'),
  at('welcome-series-running', 'a week on', 'welcome-week'),
  at('welcome-series-short', 'waiting for money', 'welcome-short'),
  at('welcome-series-sam', 'waiting for money, as Sam sees it', 'welcome-sam'),
  at('welcome-series-off', 'paused, five partway', 'welcome-off'),
  at('welcome-series-cannot', 'no sign-ups from her product', 'welcome-cannot'),
  at('welcome-series-desktop-ready', 'computer, before it is on', 'welcome-ready', 'desktop'),
  at('welcome-series-desktop', 'computer, a week on beside the list', 'welcome-week', 'desktop'),
  at('welcome-series-desktop-short', 'computer, waiting for money', 'welcome-short', 'desktop'),
];

const step = (scene: string, caption: string) => ({
  scene: scene === 'list' ? 'playbooks-starters' : `welcome-series${scene}`,
  caption,
});

export const welcomeFlows = [
  {
    key: 'welcome-series-flow',
    title: 'Turn on the welcome series',
    steps: [
      // The list it leads is the starters' own (`playbooks-starters`): the same page.
      step('list', 'It leads the founders’ playbooks ready to turn on.'),
      step('', 'Each email and its timing, who it reaches and what a person costs.'),
      step('-email', 'Her second email, whole: hers to change before it goes.'),
      step('-on', 'Turned on: nothing has gone, and her old welcome flow is off.'),
      step('-running', 'A week on: each email’s numbers, who never opened, who is next.'),
      step('-short', 'With no money left, the next emails wait whole.'),
      step('-sam', 'Sam sees the same, and that Maya adds money.'),
      step('-off', 'Paused: nobody new gets in, and the five partway wait.'),
      step('-cannot', 'Without her product’s sign-ups it can’t turn on, and says where to fix it.'),
      step('-desktop', 'On a computer, the desk: the list beside the series.'),
    ],
  },
];
