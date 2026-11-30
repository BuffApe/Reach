// The team inbox (C-020, C-021, C-114, C-116, C-023; Q18): on a phone the views, a view's
// conversations, a thread that fills the screen, and each way it goes wrong; on a tablet the views
// or a view beside the thread; on a computer the one column with the Inbox's views, the list and
// the thread, and the person beside it at 1440 px. Every scene is one of the inbox's states.
import type { Scene } from './scene-kit.ts';
import { aiFlows, aiScenes } from './scenes-ai.ts';
import { inboxScene as at } from './scenes-inbox-kit.ts';
import { readFlows, readScenes } from './scenes-read.ts';
import { writeFlows, writeScenes } from './scenes-write.ts';

const phone: Scene[] = [
  at('inbox-views', 'Inbox · her views, each with its count', 'inbox-views'),
  at('inbox-for-me', 'Inbox · For me', 'inbox-for-me'),
  at('inbox-shared', 'Inbox · Shared, who holds each', 'inbox-shared'),
  at('inbox-select', 'Inbox · two chosen, Done or hand to Sam', 'inbox-select'),
  at('inbox-thread', 'Inbox · a thread, with Sam’s note', 'inbox-thread'),
  at('inbox-mention', 'Inbox · a note, “@” offers Sam', 'inbox-mention'),
  at('inbox-sent', 'Inbox · her reply sent, with Undo', 'inbox-sent'),
  at('inbox-replying', 'Inbox · Sam has this, and is replying', 'inbox-replying'),
  at(
    'inbox-second-reply',
    'Inbox · Sam replied a minute ago, send yours too?',
    'inbox-second-reply',
  ),
  at('inbox-long', 'Inbox · a long thread, the older emails folded', 'inbox-long'),
  at('inbox-opted-out', 'Inbox · she asked not to be emailed', 'inbox-opted-out'),
  at('inbox-reminder', 'Inbox · no reply since Monday', 'inbox-reminder'),
  at('inbox-race', 'Inbox · Sam picked it up first', 'inbox-race'),
  at('inbox-denied', 'Inbox · Sam can’t take what Maya holds', 'inbox-denied'),
  at('inbox-watcher', 'Inbox · a watcher reads and notes', 'inbox-watcher'),
  at('inbox-snooze-choices', 'Inbox · snooze until when', 'inbox-snooze-choices'),
  at('inbox-snoozed', 'Inbox · snoozed, with Undo', 'inbox-snoozed'),
  at('inbox-search', 'Inbox · search in plain words', 'inbox-search'),
  at('inbox-empty-view', 'Inbox · Spam, empty', 'inbox-empty-view'),
  at('inbox-offline', 'Inbox · a thread, offline', 'inbox-offline'),
  at('inbox-slow', 'Inbox · Shared, loading', 'inbox-slow'),
];

const tablet: Scene[] = [
  at('inbox-tablet', 'Inbox · tablet, the views', 'inbox-views', 'tablet'),
  at('inbox-tablet-thread', 'Inbox · tablet, For me beside a thread', 'inbox-thread', 'tablet'),
  at('inbox-tablet-replying', 'Inbox · tablet, Sam has this', 'inbox-replying', 'tablet'),
];

const desktop: Scene[] = [
  at('inbox-desktop', 'Inbox · computer, For me and a thread', 'inbox-thread', 'desktop'),
  at('inbox-desktop-shared', 'Inbox · computer, Shared', 'inbox-shared', 'desktop'),
  at('inbox-desktop-long', 'Inbox · computer, a long thread', 'inbox-long', 'desktop'),
  at('inbox-desktop-second', 'Inbox · computer, send yours too?', 'inbox-second-reply', 'desktop'),
  at('inbox-desktop-search', 'Inbox · computer, search', 'inbox-search', 'desktop', [
    { type: 'inbox-open', id: 'conversation-priya-update' },
  ]),
  at('inbox-wide', 'Inbox · 1440, the person beside the thread', 'inbox-thread', 'admin'),
  at(
    'inbox-wide-opted-out',
    'Inbox · 1440, she asked not to be emailed',
    'inbox-opted-out',
    'admin',
  ),
];

export const inboxScenes: Scene[] = [
  ...phone,
  ...tablet,
  ...desktop,
  ...writeScenes,
  ...readScenes,
  ...aiScenes,
];

/** Answering from the inbox (J3, its AI left out) and a day of team email (J10, Q18). */
export const inboxFlows = [
  {
    key: 'inbox-answer',
    title: 'Answer from the inbox',
    steps: [
      { scene: 'inbox-views', caption: '8 AM: For me has 4, Shared has 7.' },
      {
        scene: 'inbox-shared',
        caption: 'Shared says who holds each, and that Sam is replying to Dana.',
      },
      {
        scene: 'inbox-long',
        caption: 'Tomas asks about a team plan; the older emails are folded.',
      },
      {
        scene: 'inbox-race',
        caption: 'Sam picked it up a moment before her; she can still take it.',
      },
      { scene: 'inbox-snooze-choices', caption: 'Omar’s call can wait: snooze it until Thursday.' },
      { scene: 'inbox-snoozed', caption: 'It leaves For me, with Undo.' },
      { scene: 'inbox-search', caption: 'Plain words find the investor she met at demo day.' },
      { scene: 'inbox-select', caption: 'Two chosen at once: Done, or hand them to Sam.' },
    ],
  },
  {
    key: 'inbox-team-day',
    title: 'A day of team email',
    steps: [
      {
        scene: 'inbox-for-me',
        caption: 'For me: her own address, what she holds, and Sam’s mention.',
      },
      {
        scene: 'inbox-thread',
        caption: 'Priya’s reply reads cleanly, with Sam’s note and what it answers.',
      },
      { scene: 'inbox-sent', caption: 'She replies from maya@, signed; Undo for a few seconds.' },
      { scene: 'inbox-replying', caption: 'Sam is replying to Dana, so she leaves it to him.' },
      {
        scene: 'inbox-mention',
        caption: 'A note to the team: “@” offers Sam, and his phone buzzes.',
      },
      {
        scene: 'inbox-second-reply',
        caption: 'Sam replied a minute ago: she is asked before she sends hers.',
      },
      { scene: 'inbox-reminder', caption: 'Lena never answered: the reminder brings it back.' },
      {
        scene: 'inbox-desktop',
        caption: 'On a computer: the sections, then the views, the list and the thread.',
      },
      { scene: 'inbox-wide', caption: 'At 1440 the person sits beside the thread.' },
    ],
  },
  {
    key: 'inbox-who-may',
    title: 'Who may do what in the inbox',
    steps: [
      { scene: 'inbox-replying', caption: 'Sam has it: Maya, the owner, can take any back.' },
      {
        scene: 'inbox-denied',
        caption: 'Sam, a teammate, can’t take what Maya holds; he asks her.',
      },
      { scene: 'inbox-watcher', caption: 'Ali, a watcher, reads and writes notes, never replies.' },
      {
        scene: 'inbox-opted-out',
        caption: 'Hana turned email off: she is told before she replies.',
      },
      { scene: 'inbox-offline', caption: 'Offline: nothing is sent, and she is told.' },
    ],
  },
  ...writeFlows,
  ...readFlows,
  ...aiFlows,
];
