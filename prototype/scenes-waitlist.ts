// The waitlist with referral ranks (C-035), J4 in Maya's workspace for Lumen Notes for Teams: set up
// with its recipe and the reward in her words, its confirmation email read whole, just turned on
// with the page's link and the code for her site, a week on with the line (confirmed, never
// confirmed, sent to the end and why, the milestone, the top), letting the first 50 in with who and
// what it costs before it goes, a reward changed after people joined, closed, waiting on an empty
// balance or a pause, Sam's view, Home's card, and the desk. Then the page as a visitor sees it.
// Made from the named states (`seeds-founders.ts`). Sample text, in English.

import { one, type Scene, tap } from './scene-kit.ts';
import { frameScene, pageScene } from './scenes-founders-kit.ts';
import { commonFor } from './scenes-inbox-kit.ts';
import { homeProps } from './scenes-playbooks-parts.ts';
import { seed } from './seeds.ts';
import { homeWaitlist } from './waitlist-props.ts';

const home = homeWaitlist(seed('waitlist-home'), commonFor(), tap);

export const waitlistScenes: Scene[] = [
  frameScene('waitlist-referral-ranks', 'Waitlist · set up, before it is on', 'waitlist-ready'),
  frameScene('waitlist-email', 'Waitlist · its confirmation email, whole', 'waitlist-ready', {
    extra: {
      editing: 'confirm',
      // The sheet draws the email's words only when they can change (EditSheet).
      onEditValue: tap,
      onEditBody: tap,
      editValue: 'Send "Confirm your place on the list"',
      editBody:
        'Hi, tap the button to confirm your place on the Lumen Notes for Teams list. Until you do, you are not on it.\n\nIf this wasn’t you, ignore this email: nothing else will come.\n\nMaya',
    },
  }),
  frameScene('waitlist-on', 'Waitlist · just on: the link and the code', 'waitlist-on'),
  frameScene('waitlist-week', 'Waitlist · a week on: the line', 'waitlist-week'),
  frameScene('waitlist-let', 'Waitlist · let the first 50 in', 'waitlist-let'),
  frameScene('waitlist-let-done', 'Waitlist · 50 let in', 'waitlist-let-done'),
  frameScene(
    'waitlist-reward-warn',
    'Waitlist · the reward, after people joined',
    'waitlist-reward-warn',
  ),
  frameScene('waitlist-off', 'Waitlist · closed', 'waitlist-off'),
  frameScene('waitlist-empty', 'Waitlist · waiting on the balance', 'waitlist-empty'),
  frameScene('waitlist-teammate', 'Waitlist · Sam’s view', 'waitlist-teammate'),
  frameScene('waitlist-error', 'Waitlist · didn’t load', 'waitlist-week', {
    extra: { load: 'error' },
  }),
  frameScene('waitlist-offline', 'Waitlist · offline', 'waitlist-week', { net: 'offline' }),
  one('waitlist-home', 'Home · the waitlist’s milestone', 'ShellHomeView', {
    ...homeProps,
    playbook: home.playbook,
    onPlaybook: tap,
  }),
  frameScene('waitlist-desktop', 'Waitlist · computer, set up beside the list', 'waitlist-ready', {
    frame: 'desktop',
  }),
  frameScene('waitlist-desktop-week', 'Waitlist · computer, a week on', 'waitlist-week', {
    frame: 'desktop',
  }),
];

/** The page her people see (`/join/[slug]`), on Reach's address in her business's name. */
export const waitlistPageScenes: Scene[] = [
  pageScene('join-open', 'Waitlist page · join', 'waitlist-page'),
  pageScene('join-friend', 'Waitlist page · from a friend’s link', 'waitlist-page-friend'),
  pageScene('join-sent', 'Waitlist page · check your email', 'waitlist-page-sent'),
  pageScene(
    'join-confirmed',
    'Waitlist page · confirmed, their place and link',
    'waitlist-page-confirmed',
  ),
  pageScene('join-rank', 'Waitlist page · a week on, moved up by friends', 'waitlist-page-rank'),
  pageScene('join-already', 'Waitlist page · already on the list', 'waitlist-page-already'),
  pageScene('join-full', 'Waitlist page · full', 'waitlist-page-full'),
  pageScene('join-closed', 'Waitlist page · closed', 'waitlist-page-closed'),
  pageScene('join-left', 'Waitlist page · left the list', 'waitlist-page-confirmed', {
    extra: { state: 'left' },
  }),
  pageScene('join-error', 'Waitlist page · didn’t load', 'waitlist-page', {
    extra: { failed: true },
  }),
  pageScene('join-offline', 'Waitlist page · offline', 'waitlist-page', { net: 'offline' }),
  pageScene('join-desktop', 'Waitlist page · computer', 'waitlist-page-friend', {
    frame: 'desktop',
  }),
  pageScene(
    'join-desktop-confirmed',
    'Waitlist page · computer, their place',
    'waitlist-page-rank',
    {
      frame: 'desktop',
    },
  ),
];

const step = (scene: string, caption: string) => ({ scene, caption });

export const waitlistFlows = [
  {
    key: 'waitlist-flow',
    title: 'Turn on the waitlist, and let the first 50 in',
    steps: [
      step(
        'waitlist-referral-ranks',
        'Its recipe: the page, the confirmation, the line, milestones.',
      ),
      step('waitlist-email', 'The confirmation email, whole: only a confirmed sign-up counts.'),
      step('waitlist-on', 'On: the page’s link, and the code for her site.'),
      step('join-open', 'Her page: an email and nothing else, and what they agree to.'),
      step('join-sent', 'Check your email: until they confirm, they are not on it.'),
      step('join-confirmed', 'Confirmed: their place, how it moves, and their link.'),
      step('join-friend', 'A friend’s link: it never names the friend.'),
      step('waitlist-week', 'A week on: 248 confirmed, who didn’t, who went to the end, the top.'),
      step('waitlist-home', 'Home: 100 confirmed, a milestone.'),
      step('waitlist-let', 'Let the first 50 in: who, until when, from where, what it costs.'),
      step('waitlist-let-done', 'Sent: their invites work for a week.'),
      step(
        'waitlist-reward-warn',
        'A new reward after people joined: they were promised the old one.',
      ),
      step('waitlist-off', 'Closed: the page takes no names, and everyone keeps their place.'),
      step('join-closed', 'The page, closed.'),
      step('waitlist-desktop-week', 'On a computer, the desk: the list beside the waitlist.'),
    ],
  },
];
