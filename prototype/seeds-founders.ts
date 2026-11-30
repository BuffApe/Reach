/**
 * The founders' playbooks as named states (C-035 to C-037): the waitlist and its page, the updates
 * sent once, and the nudges. Each is built by playing real store actions from the workspace with
 * her people in, her address connected and her flows running.
 */
import { sampleAddress } from './data/topics.ts';
import { LET_IN, visitor, waitlistWords } from './data/waitlist.ts';
import { investorsOf } from './onetime-store.ts';
import { seedBalance } from './seeds-balance.ts';
import { type Action, type Page, reduce } from './store.ts';

const G = 'prototype.group.founders';

/** The panel's words for each state. */
export const founderStates = [
  { key: 'waitlist-ready', label: 'prototype.state.waitlistReady', group: G },
  { key: 'waitlist-on', label: 'prototype.state.waitlistOn', group: G },
  { key: 'waitlist-week', label: 'prototype.state.waitlistWeek', group: G },
  { key: 'waitlist-let', label: 'prototype.state.waitlistLet', group: G },
  { key: 'waitlist-let-done', label: 'prototype.state.waitlistLetDone', group: G },
  { key: 'waitlist-reward-warn', label: 'prototype.state.waitlistRewardWarn', group: G },
  { key: 'waitlist-off', label: 'prototype.state.waitlistOff', group: G },
  { key: 'waitlist-empty', label: 'prototype.state.waitlistEmpty', group: G },
  { key: 'waitlist-teammate', label: 'prototype.state.waitlistTeammate', group: G },
  { key: 'waitlist-home', label: 'prototype.state.waitlistHome', group: G },
  { key: 'waitlist-page', label: 'prototype.state.waitlistPage', group: G },
  { key: 'waitlist-page-friend', label: 'prototype.state.waitlistPageFriend', group: G },
  { key: 'waitlist-page-sent', label: 'prototype.state.waitlistPageSent', group: G },
  { key: 'waitlist-page-confirmed', label: 'prototype.state.waitlistPageConfirmed', group: G },
  { key: 'waitlist-page-rank', label: 'prototype.state.waitlistPageRank', group: G },
  { key: 'waitlist-page-already', label: 'prototype.state.waitlistPageAlready', group: G },
  { key: 'waitlist-page-full', label: 'prototype.state.waitlistPageFull', group: G },
  { key: 'waitlist-page-closed', label: 'prototype.state.waitlistPageClosed', group: G },
  { key: 'once-launch', label: 'prototype.state.onceLaunch', group: G },
  { key: 'once-launch-started', label: 'prototype.state.onceLaunchStarted', group: G },
  { key: 'once-launch-paused', label: 'prototype.state.onceLaunchPaused', group: G },
  { key: 'once-launch-short', label: 'prototype.state.onceLaunchShort', group: G },
  { key: 'once-launch-postal', label: 'prototype.state.onceLaunchPostal', group: G },
  { key: 'once-beta', label: 'prototype.state.onceBeta', group: G },
  { key: 'once-beta-joins', label: 'prototype.state.onceBetaJoins', group: G },
  { key: 'once-investor', label: 'prototype.state.onceInvestor', group: G },
  { key: 'once-investor-sheet', label: 'prototype.state.onceInvestorSheet', group: G },
  { key: 'once-investor-sent', label: 'prototype.state.onceInvestorSent', group: G },
  { key: 'once-investor-nobody', label: 'prototype.state.onceInvestorNobody', group: G },
  { key: 'once-investor-teammate', label: 'prototype.state.onceInvestorTeammate', group: G },
  { key: 'nudge-trial', label: 'prototype.state.nudgeTrial', group: G },
  { key: 'nudge-trial-month', label: 'prototype.state.nudgeTrialMonth', group: G },
  { key: 'nudge-trial-on', label: 'prototype.state.nudgeTrialOn', group: G },
  { key: 'nudge-trial-week', label: 'prototype.state.nudgeTrialWeek', group: G },
  { key: 'nudge-trial-off', label: 'prototype.state.nudgeTrialOff', group: G },
  { key: 'nudge-trial-paused', label: 'prototype.state.nudgeTrialPaused', group: G },
  { key: 'nudge-trial-empty', label: 'prototype.state.nudgeTrialEmpty', group: G },
  { key: 'nudge-trial-teammate', label: 'prototype.state.nudgeTrialTeammate', group: G },
  { key: 'nudge-onboarding', label: 'prototype.state.nudgeOnboarding', group: G },
  { key: 'nudge-onboarding-ready', label: 'prototype.state.nudgeOnboardingReady', group: G },
  { key: 'nudge-onboarding-week', label: 'prototype.state.nudgeOnboardingWeek', group: G },
] as const;

export type FounderState = (typeof founderStates)[number]['key'];

const keys: ReadonlySet<string> = new Set(founderStates.map((s) => s.key));

export const isFounderState = (s: string): s is FounderState => keys.has(s);

const play = (page: Page, ...actions: Action[]): Page => actions.reduce(reduce, page);
const open = (id: string): Action => ({ type: 'playbook-open', id });

/** A visitor joins with their email and confirms by the link it sends. */
const joined: Action[] = [
  { type: 'waitlist-visit' },
  { type: 'waitlist-email', text: visitor.email },
  { type: 'waitlist-join' },
  { type: 'waitlist-confirm' },
];

/** The waitlist's states: on its page in the app, and its page as a visitor sees it. */
function seedWaitlist(state: FounderState, base: Page): Page {
  const ready = play(base, open('waitlist'));
  const on = play(ready, { type: 'waitlist-on' });
  const week = play(on, { type: 'waitlist-week' });
  const letting = play(
    week,
    { type: 'waitlist-let' },
    { type: 'waitlist-let-text', text: `${LET_IN}` },
  );
  const page = (...a: Action[]) => play(week, { type: 'waitlist-visit' }, ...a);
  switch (state) {
    case 'waitlist-ready':
      return ready;
    case 'waitlist-on':
      return on;
    case 'waitlist-week':
      return week;
    case 'waitlist-let':
      return letting;
    case 'waitlist-let-done':
      return play(letting, { type: 'waitlist-let-send' });
    case 'waitlist-reward-warn':
      return play(
        week,
        { type: 'waitlist-reward-edit' },
        { type: 'waitlist-reward-text', text: waitlistWords.rewardNew },
        { type: 'waitlist-reward-save' },
      );
    case 'waitlist-off':
      return play(week, { type: 'waitlist-off' });
    case 'waitlist-empty':
      return play(
        seedBalance('balance-zero', base),
        { type: 'go', screen: 'reaches' },
        open('waitlist'),
        { type: 'waitlist-on' },
      );
    case 'waitlist-teammate':
      return play(week, { type: 'sendas-viewer', viewer: 'teammate' });
    case 'waitlist-home':
      return play(week, { type: 'go', screen: 'home' });
    case 'waitlist-page':
      return page();
    case 'waitlist-page-friend':
      return play(week, { type: 'waitlist-visit', ref: true });
    case 'waitlist-page-sent':
      return play(week, ...joined.slice(0, 3));
    case 'waitlist-page-confirmed':
      return play(week, ...joined);
    case 'waitlist-page-rank':
      return play(week, { type: 'waitlist-return' });
    case 'waitlist-page-already':
      return page(
        { type: 'waitlist-email', text: 'nadia.rahman@example.com' },
        { type: 'waitlist-join' },
      );
    case 'waitlist-page-full':
      // She chose to stop at 250: two more confirm, and the next visitor finds it full.
      return play(
        ready,
        { type: 'playbook-choose', step: 'cap', option: '250' },
        { type: 'waitlist-on' },
        { type: 'waitlist-week' },
        ...joined,
        { type: 'waitlist-visit' },
        { type: 'waitlist-email', text: 'tomas.reyes@example.com' },
        { type: 'waitlist-join' },
        { type: 'waitlist-confirm' },
        { type: 'waitlist-visit' },
      );
    default:
      return play(week, { type: 'waitlist-off' }, { type: 'waitlist-visit' });
  }
}

/** The updates sent once: the launch, the beta ask, and the investor update. */
function seedOnce(state: FounderState, base: Page): Page {
  // Her postal address given (C-063), so a marketing update can go; one state shows it missing.
  const addressed = (page: Page) =>
    play(
      page,
      { type: 'go', screen: 'postal' },
      { type: 'topics-address', address: sampleAddress },
      { type: 'topics-address-save' },
    );
  const ready = addressed(base);
  const launch = play(ready, open('launch'));
  const investor = play(base, open('investor'));
  switch (state) {
    case 'once-launch':
      return launch;
    case 'once-launch-postal':
      return play(base, open('launch'));
    case 'once-launch-started':
      return play(launch, { type: 'once-start', id: 'launch' });
    case 'once-launch-paused':
      return play(ready, { type: 'send-bounces' }, open('launch'));
    case 'once-launch-short':
      return play(addressed(seedBalance('balance-zero', base)), open('launch'));
    case 'once-beta':
      return play(ready, open('beta-feedback'));
    case 'once-beta-joins':
      // PLAY-06: each new beta user, two weeks after they join, as a playbook she turns on.
      return play(ready, open('beta-feedback'), { type: 'once-when', when: 'joins' });
    case 'once-investor':
      return investor;
    case 'once-investor-sheet':
      return play(investor, { type: 'once-review' });
    case 'once-investor-sent':
      return play(investor, { type: 'once-review' }, { type: 'once-send' });
    case 'once-investor-nobody': {
      const unmark = investorsOf(base).map(
        (p): Action => ({ type: 'kinds-set', id: p.id, kind: 'customer' }),
      );
      return play(base, ...unmark, open('investor'));
    }
    default:
      return play(investor, { type: 'sendas-viewer', viewer: 'teammate' });
  }
}

/** The nudges: the trial one before and after it is on, and the onboarding one. */
function seedNudges(state: FounderState, base: Page): Page {
  const trial = play(base, open('trial-ending'));
  const on = play(trial, { type: 'nudge-on' });
  const week = play(on, { type: 'nudge-week' });
  const onboarding = play(base, open('onboarding'));
  const ready = play(onboarding, { type: 'nudge-event' });
  const empty = play(seedBalance('balance-zero', base), open('trial-ending'), { type: 'nudge-on' });
  switch (state) {
    case 'nudge-trial':
      return trial;
    case 'nudge-trial-month':
      // PLAY-06: a month off in the second email needs a yes to offers, which nobody has given.
      return play(trial, { type: 'playbook-choose', step: 'offer', option: 'month' });
    case 'nudge-trial-on':
      return on;
    case 'nudge-trial-week':
      return week;
    case 'nudge-trial-off':
      return play(week, { type: 'playbook-off' });
    case 'nudge-trial-paused':
      return play(week, { type: 'send-bounces' }, open('trial-ending'));
    case 'nudge-trial-empty':
      return empty;
    case 'nudge-trial-teammate':
      return play(empty, { type: 'sendas-viewer', viewer: 'teammate' });
    case 'nudge-onboarding':
      return onboarding;
    case 'nudge-onboarding-ready':
      return ready;
    default:
      return play(ready, { type: 'nudge-on' }, { type: 'nudge-week' });
  }
}

/** A page for one state; `base` is the workspace with her flows running, on Home. */
export function seedFounders(state: FounderState, base: Page): Page {
  if (state.startsWith('waitlist-')) return seedWaitlist(state, base);
  if (state.startsWith('once-')) return seedOnce(state, base);
  return seedNudges(state, base);
}
