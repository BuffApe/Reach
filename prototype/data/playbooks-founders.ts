/**
 * The founders' playbooks of the first release beyond C-033's (C-035 to C-037): the waitlist with
 * referral ranks, three updates sent once (a launch, an investor update, a beta feedback ask, which
 * can also ask each new beta user) and two nudges started by her product's events (a trial that
 * ended without paying, with a month off if she picks it; someone who signed up and hasn't made a
 * first note). Each is a row in the playbook list and a page of its own on the frame. The nudges
 * turn on as flows (C-065); the waitlist and the updates have pages of their own.
 * The nudges are `playbooks-nudges.ts`, and how they all write a step `playbook-steps.ts`. Sample
 * content, in English, as her flows are.
 */
import { empty, from, fromNow, mail, send, tellEnd } from './playbook-steps.ts';
import type { PlaybookRec } from './playbooks.ts';
import { nudgePlaybooks } from './playbooks-nudges.ts';

/** The waitlist page's own address, on Reach's address (Q10; a domain of her own comes later). */
export const WAITLIST_PAGE = 'reach.buffape.example/join/lumen-notes-teams';

/** C-035: the page, the double opt-in, a place that goes up when friends confirm, and milestones. */
export const waitlistPlaybook: PlaybookRec = {
  id: 'waitlist',
  icon: 'list-ordered',
  name: 'Waitlist with referral ranks',
  line: 'A page to join your launch list, where friends who confirm move people up.',
  steps: [
    { id: 'when', kind: 'when', title: 'Someone joins on your page', detail: WAITLIST_PAGE },
    {
      id: 'confirm',
      kind: 'do',
      title: 'Send “Confirm your place on the list”',
      detail: `From ${from}`,
      body: 'Hi, tap the button to confirm your place on the Lumen Notes for Teams list. Until you do, you are not on it.\n\nIf this wasn’t you, ignore this email: nothing else will come.\n\nMaya',
    },
    {
      id: 'place',
      kind: 'do',
      title: 'Once they confirm: their place, and a link to share',
      detail: 'Only a confirmed sign-up counts',
    },
    {
      id: 'moves',
      kind: 'decide',
      title: 'How the line moves',
      options: [
        { id: 'friends', label: 'Each friend who confirms moves them up 5 places' },
        { id: 'order', label: 'In the order they confirmed' },
      ],
      chosen: 'friends',
    },
    {
      id: 'cap',
      kind: 'decide',
      title: 'When the page stops taking names',
      options: [
        { id: 'open', label: 'When you let everyone in' },
        { id: '250', label: 'At 250 confirmed' },
      ],
      chosen: 'open',
    },
    {
      id: 'tell',
      kind: 'do',
      title: 'Tell me at each milestone',
      detail: '100 confirmed, then 250, 500 and 1,000: a note on Home',
    },
  ],
  reach: {
    who: 'Only people who join on your page and confirm their email. Nobody already in People is added or emailed.',
    short: 'Who joins on your page',
  },
  words:
    'From your website (“Notes that sort themselves, so you can find them by asking”) and what Reach knows about Lumen Notes for Teams. In your Lumen Notes email layout, signed by Maya.',
};

/** C-036: three updates sent once. Each opens the update card with its people and words filled. */
const once = (
  id: string,
  icon: PlaybookRec['icon'],
  name: string,
  line: string,
  who: string,
  short: string,
  words: string,
): PlaybookRec => ({ id, icon, name, line, steps: [], reach: { who, short }, words });

export const launchPlaybook = once(
  'launch',
  'flag',
  'Launch announcement',
  'Tells everyone who agreed to updates that Lumen Notes for Teams is here.',
  'Everyone on your list who agreed to product updates. Nobody who asked you to stop.',
  'Everyone who agreed to product updates',
  'From your website and what Reach knows about Lumen Notes for Teams, in your newsletter style, in your Lumen Notes email layout, signed by Maya.',
);

export const investorPlaybook = once(
  'investor',
  'trending-up',
  'Investor update',
  'Your monthly update, from this month’s numbers, one email each.',
  'The people you marked Investor in People, one email each from your own address. Never a list, never anyone else.',
  'Your investors, one email each',
  'From your October update and this month’s numbers from Stripe and Reach. Plain, from your own address, signed Maya.',
);

/**
 * C-036 and PLAY-06: one question to her beta users. To everyone now, it is an update sent once
 * (its page is the update as it would go); "when someone joins", C-033's "Ask beta users one
 * question" folded in, it is this recipe, turned on as a flow, two weeks after each one joins.
 */
export const betaPlaybook: PlaybookRec = {
  id: 'beta-feedback',
  icon: 'lightbulb',
  name: 'Beta feedback',
  line: 'One question to your beta users: everyone now, or each one as they join.',
  steps: [
    { id: 'when', kind: 'when', title: 'Someone joins your beta', detail: fromNow },
    { id: 'wait', kind: 'do', title: 'Wait two weeks' },
    mail(
      'mail',
      'One question about Lumen Notes',
      'Hi {first name}, you have used Lumen Notes for two weeks. What is the one thing you wish it did? One line back is plenty.\n\nMaya',
    ),
    { id: 'tell', kind: 'do', title: 'Tell me if they reply', detail: 'A note on Home' },
  ],
  reach: {
    who: 'Anyone tagged beta user from now on who agreed to product updates, two weeks after they join. Nobody already in your beta, and nobody who asked you to stop.',
    short: 'Beta users who join from now on',
  },
  words:
    'From your website and what your beta users asked about most. In your Lumen Notes email layout, signed by Maya.',
  // Two weeks in: after a sign-up's first week.
  signUpDays: [14],
  flow: {
    ...empty,
    steps: [
      { id: 'when', kind: 'when', text: 'Someone joins your beta' },
      { id: 'wait', kind: 'do', act: 'wait', text: 'Wait two weeks', wait: '2w' },
      send('mail', 'Send the One question email'),
      tellEnd('Tell me if they reply', true),
    ],
    entry: 'Anyone tagged beta user from now on',
    exit: 'Stops after the email, or when they reply',
    stopsFor: ['replies'],
    source: { kind: 'list', connected: true },
    topic: 'updates',
  },
};

/** The updates sent once (C-036). */
export const oncePlaybooks: readonly PlaybookRec[] = [
  launchPlaybook,
  investorPlaybook,
  betaPlaybook,
];

/** Every playbook these three changes add, in the order the list shows them. */
export const founderPlaybooks: readonly PlaybookRec[] = [
  waitlistPlaybook,
  ...oncePlaybooks,
  ...nudgePlaybooks,
];
