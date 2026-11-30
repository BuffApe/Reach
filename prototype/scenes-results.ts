// Journey 2 (C-013 to C-016): the people behind a count, by name (scenes-results-people.ts); the
// results with each number opening to people, the funnel and the days; the pause on bounces; and
// Home's paused banner, the rule's and Reach's team's; and the founder's side of Reach's pause
// (C-130), Home to Results, where Write to us takes Resume's place. Sample text, in English.

import { FERNWOOD_PEOPLE } from './data/console-sending.ts';
import { few } from './data/console-workspaces.ts';
import { AFTER_SEND, PEOPLE, RESULTS, UPDATE_TAKEN, usd } from './data/facts.ts';
import { hueFor } from './data/people.ts';
import { WAITING_FLOW_COUNT, WAITING_UPDATE } from './data/resume.ts';
import { named, risky, suppressed } from './data/update.ts';
import { one, type Scene, shell, tap, withStates } from './scene-kit.ts';
import { homeDay, homeMe } from './scenes-balance.ts';
import { pauseBody, subject } from './scenes-card-parts.ts';
import { bounced, fatigued, opened, recipients, unagreed } from './scenes-results-people.ts';

const point = (id: string, label: string, value: number) => ({
  id,
  label,
  value,
  display: String(value),
});
/** Each count with its rate under it: delivered and bounced of sent, the rest of delivered. */
const figures = (r: typeof risky) => {
  const pct = (part: number, of: number) =>
    new Intl.NumberFormat('en-US', { style: 'percent' }).format(part / of);
  const one = (id: string, label: string, value: number, word: string, of: number) => ({
    id,
    label,
    value: value.toLocaleString('en-US'),
    rate: `${pct(value, of)} ${word}`,
  });
  return [
    one('delivered', 'Delivered', r.delivered, 'delivered', r.sent),
    one('opened', 'Opened', r.opened, 'opened', r.delivered),
    one('clicked', 'Clicked', r.clicked, 'clicked', r.delivered),
    one('replies', 'Replies', r.replies, 'replied', r.delivered),
    one('bounced', 'Bounced', r.bounced, 'bounced', r.sent),
    // What it took: its line in her history, as the balance shows it.
    { id: 'cost', label: 'Spent', value: usd(UPDATE_TAKEN) },
  ];
};
/** The first few behind a count, as faces: from the named lists, each in their own hue. */
const facesOf = (kind: keyof typeof named) =>
  named[kind].slice(0, 3).map((n) => ({ name: n.who, hue: hueFor(n.who) }));
const list = (id: keyof typeof named, label: string, count: string, help?: string) => ({
  id,
  label,
  count,
  help,
  faces: facesOf(id),
});
const day = (n: number, value: number) => point(`d${n}`, `Nov ${19 + n}, 2026`, value);
export const results = {
  ...shell,
  subject,
  sent: `Sent Nov 19, 2026 · ${RESULTS.sent} people`,
  // What the build says (app.results.repliesInbox): replies land in her inbox (SEND-18).
  repliesNote:
    'Replies to hello@lumennotes.example land in your inbox, each linked to this update. An unsubscribe or a stop is honored at once.',
  updated: 'Updated Nov 22, 2026, 2:00 PM. Opens and clicks keep coming in for a few days.',
  figures: figures({ ...RESULTS, complaints: 0 }),
  funnel: [
    point('sent', 'Sent', RESULTS.sent),
    point('delivered', 'Delivered', 281),
    point('opened', 'Opened', 142),
    point('clicked', 'Clicked', 36),
  ],
  days: [day(0, 88), day(1, 36), day(2, 14), day(3, 4)],
  lists: [
    list('opened', 'Opened', '142'),
    list('clicked', 'Clicked', '36'),
    list('replied', 'Replies', '4', 'In your inbox, each linked to this update'),
    list('bounced', 'Bounced', '6'),
  ],
  onBack: tap,
  onResume: tap,
  onList: tap,
};
export const paused = {
  ...results,
  figures: figures(risky),
  funnel: [
    point('sent', 'Sent', risky.sent),
    point('delivered', 'Delivered', 244),
    point('opened', 'Opened', 91),
    point('clicked', 'Clicked', 18),
  ],
  days: [day(0, 58), day(1, 22), day(2, 8), day(3, 3)],
  lists: [
    list('opened', 'Opened', '91'),
    list('clicked', 'Clicked', '18'),
    list('replied', 'Replies', '2', 'In your inbox, each linked to this update'),
    list('bounced', 'Bounced', '43', 'Reach has stopped emailing them'),
    list('spam', 'Marked as spam', '5', 'Reach has stopped emailing them'),
  ],
  paused: {
    title: 'Sending is paused',
    body: pauseBody,
  },
  // Resume asks first (SEND-02): Thursday's update, its people and the most it takes, then the flows.
  resume: {
    goes: `“${WAITING_UPDATE.subject}” goes to ${WAITING_UPDATE.people} people, at most ${usd(WAITING_UPDATE.atMostCents)}. Then ${WAITING_FLOW_COUNT} flows carry on.`,
    skips: `Reach still skips the ${suppressed} addresses that bounced or marked an email as spam.`,
    confirm: `Resume and send to ${WAITING_UPDATE.people} people`,
  },
};

const home = {
  name: 'Maya',
  today: homeDay(),
  me: homeMe,
  balance: usd(AFTER_SEND),
  siteRead: true,
  emailSent: true,
  peopleCount: PEOPLE.total,
  domain: 'ready',
  next: 'update',
  onSelect: tap,
  onBalance: tap,
  onNext: tap,
  onPeople: tap,
};

const framed = (f: 'tablet' | 'desktop', key: string, title: string): Scene =>
  ({ ...one(key, title, 'ShellUpdateResultsView', results), frame: f }) as Scene;

/**
 * Reach's team paused it: who, in one line that fits beside Write to us at 390, and a mail to
 * Reach's support; never why (CONSOLE-04).
 */
const byReach = { title: 'We paused your sending', action: 'Write to us' };
const homeByReach = { ...home, paused: byReach, onPaused: tap };

/** Results while Reach's team holds the pause: no Resume, since only they can; Write to us. */
export const pausedByReach = {
  ...results,
  paused: {
    title: 'Reach’s team paused your sending',
    // What still goes, in the console's one sentence: two lines at 390 (CONSOLE-04).
    body: 'Texts, replies to one person, receipts and sign-in codes still go.',
    by: 'reach',
  },
  onWrite: tap,
};

/** Fernwood Yoga, as the console has it: Daniel's Home once Rosa paused its sending. */
const fernwood = few.find((w) => w.name === 'Fernwood Yoga');
const daniel = { name: fernwood?.owner.name ?? '', hue: 168 };
const fernwoodHome = {
  ...homeByReach,
  name: daniel.name.split(' ')[0],
  me: daniel,
  balance: usd(fernwood?.balanceCents ?? 0),
  peopleCount: FERNWOOD_PEOPLE,
  workspace: { name: fernwood?.name ?? '' },
};

export const resultsScenes: Scene[] = [
  one('update-people-recipients', 'Who gets it · by name', 'ShellUpdatePeopleView', recipients),
  one('update-people-skipped', "Who hasn't agreed · by name", 'ShellUpdatePeopleView', unagreed),
  one(
    'update-people-fatigued',
    'Skipped for too many emails · by name',
    'ShellUpdatePeopleView',
    fatigued,
  ),
  one('results-people-opened', 'Results · who opened it', 'ShellUpdatePeopleView', opened),
  one('results-people-bounced', 'Results · who bounced', 'ShellUpdatePeopleView', bounced),
  ...withStates('update-results', 'Results', 'ShellUpdateResultsView', results),
  one(
    'results-and-pause-on-bounces',
    'Results · sending paused on bounces',
    'ShellUpdateResultsView',
    paused,
  ),
  one('results-resume-sheet', 'Results · Resume asks what goes first', 'ShellUpdateResultsView', {
    ...paused,
    resume: { ...paused.resume, open: true },
  }),
  one('home-paused', 'Home · sending is paused', 'ShellHomeView', {
    ...home,
    // One line and "See why": why, the numbers and the rule are on Results.
    paused: { title: 'Sending is paused', action: 'See why' },
    onPaused: tap,
  }),
  // Reach's staff paused it from the console (C-130): who did, and a way to write to them.
  one('home-paused-by-reach', 'Home · Reach’s team paused sending', 'ShellHomeView', homeByReach),
  {
    ...one(
      'desktop-home-paused-by-reach',
      'Home · Reach’s team paused sending, desktop',
      'ShellHomeView',
      homeByReach,
    ),
    frame: 'desktop',
  } as Scene,
  one(
    'results-paused-by-reach',
    'Results · Reach’s team paused sending',
    'ShellUpdateResultsView',
    pausedByReach,
  ),
  one(
    'home-fernwood-paused-by-reach',
    'Home · Fernwood Yoga, Reach’s team paused sending',
    'ShellHomeView',
    fernwoodHome,
  ),
  ...(['tablet', 'desktop'] as const).map((f) =>
    framed(f, `${f}-update-results`, `Results · ${f}`),
  ),
];

export const resultsFlows = [
  {
    key: 'results-and-people',
    title: 'The results, and the people behind each number',
    steps: [
      {
        scene: 'update-people-recipients',
        caption: 'Who gets it opens by name; she can pick another topic.',
      },
      {
        scene: 'update-people-skipped',
        caption: 'Who is skipped, by name, and a button that asks them.',
      },
      {
        scene: 'update-results',
        caption: 'The next day: updated at, the funnel, and each number opens.',
      },
      {
        scene: 'results-people-opened',
        caption: 'Opened, clicked and replied open to the people.',
      },
    ],
  },
  {
    key: 'pause-on-bounces',
    title: 'Sending is paused on bounces',
    steps: [
      {
        scene: 'results-and-pause-on-bounces',
        caption: 'Why, who it stopped emailing, and what keeps going.',
      },
      {
        scene: 'results-resume-sheet',
        caption: `Resume asks first: Thursday’s update to ${WAITING_UPDATE.people} people, at most ${usd(WAITING_UPDATE.atMostCents)}, then ${WAITING_FLOW_COUNT} flows; the ${suppressed} stay skipped.`,
      },
      { scene: 'results-people-bounced', caption: 'The bounced addresses, by name.' },
      { scene: 'home-paused', caption: 'Home says so in one line, with a way to see why.' },
      { scene: 'send-entry-paused', caption: 'She can still draft while sending is paused.' },
    ],
  },
  {
    key: 'reach-paused-your-sending',
    title: 'Reach’s team paused your sending',
    steps: [
      {
        scene: 'home-paused-by-reach',
        caption:
          'Home says who paused it, in one line, and Write to us opens a mail to Reach’s support.',
      },
      {
        scene: 'send-entry-paused-by-reach',
        caption: 'The Send tab says the same; she can still draft one.',
      },
      {
        scene: 'update-card-paused-by-reach',
        caption: 'Her update waits until Reach’s team resumes it; receipts and codes still go.',
      },
      {
        scene: 'results-paused-by-reach',
        caption: 'Results has no Resume, since only Reach’s team can: Write to us takes its place.',
      },
      {
        scene: 'desktop-home-paused-by-reach',
        caption: 'On a desktop, the same one line on Home.',
      },
    ],
  },
];
