// The updates sent once (C-036), J5 in Maya's workspace: the launch as it would go (her beta users
// who agreed to product updates, tomorrow at ten their time, its cost and checks), started as a
// draft she reads before it goes, waiting on a pause or the balance, the beta ask (to everyone now,
// or, folded in by PLAY-06, to each one who joins, as a playbook she turns on), and the investor
// update with this month's numbers from Stripe, read whole before it goes one email each from her
// own address, sent, with nobody marked Investor, as Sam sees it, and on a computer. Made from the
// named states (`seeds-founders.ts`). Sample text, in English.

import type { Scene } from './scene-kit.ts';
import { frameScene, onceScene } from './scenes-founders-kit.ts';

export const onceScenes: Scene[] = [
  onceScene('launch-investor-beta-updates', 'Launch · the update as it would go', 'once-launch'),
  onceScene('launch-started', 'Launch · started as a draft', 'once-launch-started'),
  onceScene('launch-paused', 'Launch · sending is paused', 'once-launch-paused'),
  onceScene('launch-short', 'Launch · waiting on the balance', 'once-launch-short'),
  onceScene('launch-postal', 'Launch · her postal address missing', 'once-launch-postal'),
  onceScene('launch-error', 'Launch · didn’t load', 'once-launch', { extra: { load: 'error' } }),
  onceScene('launch-offline', 'Launch · offline', 'once-launch', { net: 'offline' }),
  onceScene('launch-desktop', 'Launch · computer, beside the list', 'once-launch', {
    frame: 'desktop',
  }),
  onceScene('beta-feedback', 'Beta ask · everyone now, the update as it would go', 'once-beta'),
  // PLAY-06: "Ask beta users one question" folded in, as Beta feedback's "when someone joins".
  frameScene(
    'beta-feedback-joins',
    'Beta ask · when someone joins, before it is on',
    'once-beta-joins',
  ),
  frameScene(
    'beta-feedback-joins-desktop',
    'Beta ask · computer, when someone joins, beside the list',
    'once-beta-joins',
    { frame: 'desktop' },
  ),
  onceScene('investor-update', 'Investor update · this month’s numbers', 'once-investor'),
  onceScene('investor-read', 'Investor update · read whole before it goes', 'once-investor-sheet'),
  onceScene('investor-sent', 'Investor update · sent', 'once-investor-sent'),
  onceScene('investor-nobody', 'Investor update · nobody marked Investor', 'once-investor-nobody'),
  onceScene('investor-teammate', 'Investor update · Sam’s view', 'once-investor-teammate'),
  onceScene('investor-desktop', 'Investor update · computer', 'once-investor', {
    frame: 'desktop',
  }),
];

const step = (scene: string, caption: string) => ({ scene, caption });

export const onceFlows = [
  {
    key: 'once-flow',
    title: 'Send a launch, a beta ask and an investor update',
    steps: [
      step('launch-investor-beta-updates', 'The launch as it would go: who, when, what it costs.'),
      step('launch-started', 'Started as a draft: nothing goes until she sends it.'),
      step('launch-short', 'Not enough balance: it waits, and says what it needs.'),
      step('beta-feedback', 'The beta ask: the same people, a question to reply to.'),
      step(
        'beta-feedback-joins',
        'Or each new beta user, two weeks after they join: one to turn on.',
      ),
      step('investor-update', 'Her investor update: this month’s numbers, from Stripe.'),
      step('investor-read', 'Read whole before it goes: one email each, from her address.'),
      step('investor-sent', 'Sent to Priya Nair, and kept for next month.'),
      step('investor-nobody', 'Nobody marked Investor: it says where to mark them.'),
      step('investor-teammate', 'Sam reads it; only Maya sends it.'),
    ],
  },
];
