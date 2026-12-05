// Waitlist and payments start flows (C-136): Maya's "Welcome them when they join" opens a sheet with
// the welcome as it arrives and who gets it, and Turn it on there turns it on, already set to start
// when someone joins; Priya then gives her first name on the waitlist page, is greeted by it, is a
// person at once, from the waitlist, and the welcome greets her by name with her place. Tomas pays
// on Stripe, Reach reads it within 5 minutes, and Maya's thank-you, started when Stripe says they
// paid, thanks him for Pro. The Stripe page says what Reach listens for and the last payment read;
// a flow's first step picks its start, each saying where it comes from. Each scene is a state
// played through the store (`start-flows-scene-props.ts`). Sample text.
import { one, type Scene } from './scene-kit.ts';
import {
  flowScene,
  joinPage,
  newFlow,
  pages,
  paidFlow,
  play,
  playbookPage,
  startOpen,
  stripePage,
  welcomeFlow,
} from './start-flows-scene-props.ts';
import { paidEmail, waitlistPerson, welcomeEmail } from './start-flows-template-props.ts';

const K = 'waitlist-and-payments-start-flows';
const T = 'Start flows';
const desktop = (scene: Scene): Scene => ({ ...scene, frame: 'desktop' }) as Scene;

export const startFlowsScenes: Scene[] = [
  one(K, `${T} · the waitlist page asks for a first name`, 'WaitlistPageView', {
    ...joinPage(pages.typed()),
  }),
  desktop(
    one(`${K}-join-desktop`, `${T} · the waitlist page, computer`, 'WaitlistPageView', {
      ...joinPage(pages.typed()),
    }),
  ),
  one(`${K}-placed`, `${T} · her place greets her by name`, 'WaitlistPageView', {
    ...joinPage(pages.placed()),
  }),
  desktop(
    one(`${K}-placed-desktop`, `${T} · her place, computer`, 'WaitlistPageView', {
      ...joinPage(pages.placed()),
    }),
  ),
  one(`${K}-person`, `${T} · Priya, a person at once, from the waitlist`, 'ShellPersonView', {
    ...waitlistPerson(),
  }),
  one(`${K}-welcome-sheet`, `${T} · the welcome, before it is on`, 'ShellPlaybookView', {
    ...playbookPage(pages.sheet()),
  }),
  one(`${K}-welcome-on`, `${T} · the welcome, just on`, 'ShellPlaybookView', {
    ...playbookPage(pages.on()),
  }),
  one(`${K}-welcome`, `${T} · the welcome, on, starts when someone joins`, 'ShellFlowView', {
    ...flowScene(welcomeFlow()),
  }),
  one(`${K}-welcome-start`, `${T} · the welcome’s start`, 'ShellFlowView', {
    ...flowScene(welcomeFlow(...startOpen)),
  }),
  one(`${K}-welcome-email`, `${T} · the welcome, filled from Priya joining`, 'ShellTemplateView', {
    ...welcomeEmail(false),
  }),
  one(
    `${K}-welcome-picker`,
    `${T} · the welcome’s email: first name and place`,
    'ShellTemplateView',
    {
      ...welcomeEmail(true),
    },
  ),
  one(`${K}-welcomed`, `${T} · back on the waitlist: Priya welcomed`, 'ShellPlaybookView', {
    ...playbookPage(pages.welcomed()),
  }),
  one(`${K}-stripe`, `${T} · Stripe: payments start your flows`, 'StripeView', {
    ...stripePage(play('stripe-connected')),
  }),
  desktop(
    one(`${K}-stripe-desktop`, `${T} · Stripe, computer`, 'StripeView', {
      ...stripePage(play('stripe-connected')),
    }),
  ),
  one(`${K}-stripe-unreadable`, `${T} · Stripe: can’t read payments`, 'StripeView', {
    ...stripePage(play('stripe-connected', { type: 'stripe-payments-refused' })),
  }),
  one(`${K}-paid`, `${T} · the thank-you, when Stripe says they paid`, 'ShellFlowView', {
    ...flowScene(paidFlow()),
  }),
  one(`${K}-paid-start`, `${T} · the thank-you’s start, from Stripe`, 'ShellFlowView', {
    ...flowScene(paidFlow({}, ...startOpen)),
  }),
  one(`${K}-paid-email`, `${T} · Thanks, Tomas, you’re on Pro`, 'ShellTemplateView', {
    ...paidEmail(false),
  }),
  one(`${K}-paid-picker`, `${T} · what Stripe’s payment brings`, 'ShellTemplateView', {
    ...paidEmail(true),
  }),
  one(`${K}-paid-off`, `${T} · the thank-you, Stripe not connected`, 'ShellFlowView', {
    ...flowScene(paidFlow({ off: true }, { type: 'flows-off' })),
  }),
  one(`${K}-new`, `${T} · a new flow’s start, Stripe not connected`, 'ShellFlowNewView', newFlow()),
  desktop(
    one(`${K}-paid-desk`, `${T} · computer, the start beside the flows`, 'ShellFlowView', {
      ...flowScene(paidFlow({}, ...startOpen)),
    }),
  ),
];

const s = (scene: string, caption: string) => ({ scene: `${K}${scene}`, caption });

/** The two stories, each cause before effect: Maya's welcome, then Priya joins; Stripe, then Tomas. */
export const startFlowsFlows = [
  {
    key: K,
    title: 'Waitlist and payments start flows',
    steps: [
      {
        // C-035's own scene of the waitlist a week on now shows the welcome's part.
        scene: 'waitlist-week',
        caption: 'A week after her waitlist went on, one part says what a welcome would do.',
      },
      s(
        '-welcome-sheet',
        'Welcome them when they join shows the welcome as it arrives, and who gets it.',
      ),
      s('-welcome-on', 'Turn it on, and the welcome is on. Nobody has joined since.'),
      s('-welcome', 'Open the welcome: a flow, on, that starts when someone joins her waitlist.'),
      s(
        '-welcome-start',
        'Turned off to change it, its first step names its start, beside Stripe’s and her product’s.',
      ),
      s(
        '-welcome-email',
        'Its email greets each person by first name with their place; with no name it says “there”.',
      ),
      s(
        '-welcome-picker',
        'Their place, the list’s name and who referred them come from the join, in the picker.',
      ),
      s(
        '',
        'Priya opens Maya’s waitlist page and gives her first name beside her email. It’s optional.',
      ),
      s('-placed', 'She confirms her place, and the page greets her: “You’re on the list, Priya”.'),
      // The plain greeting and Stripe before connecting are the waitlist's and Stripe's own scenes.
      { scene: 'join-confirmed', caption: 'Someone who left it empty gets the plain greeting.' },
      s('-person', 'Priya is a person at once, from the waitlist, agreed to waitlist emails only.'),
      s(
        '-welcomed',
        'On the waitlist’s page in Reach, the welcome names her: Priya, at her place.',
      ),
      {
        scene: 'stripe-connect',
        caption: 'Before Maya connects Stripe, what Reach reads says payments, once.',
      },
      s(
        '-stripe',
        'Connected: Tomas pays for Pro, and within 5 minutes Reach reads it, by itself.',
      ),
      s('-paid', 'Maya’s thank-you starts when Stripe says they paid.'),
      s('-paid-start', 'Its first step picks what starts it; each start says where it comes from.'),
      s('-paid-email', '“Thanks, Tomas, you’re on Pro” goes out, filled from his payment.'),
      s('-paid-picker', 'The plan and the total come first, from Stripe’s payment, in the picker.'),
      s('-stripe-unreadable', 'A connection that can’t read payments asks her to reconnect.'),
      s('-paid-off', 'With Stripe not connected, the flow says so and links to connect it.'),
      s('-new', 'A new flow from Stripe says the same in its first step.'),
    ],
  },
];
