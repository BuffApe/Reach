/**
 * The team inbox's journeys (C-020, C-021, C-114, C-116, C-023, C-111, C-022): answering from the
 * inbox (J3, with the AI's sort and drafts), a day of team email (J10, Q18), writing to an investor she met,
 * forwarding a contract and a reminder coming due, each from the morning after the update went.
 * What Sam does meanwhile is played as his own phone's.
 */

import type { PrototypeJourney } from '@buffcore/app-shell/prototype';
import { A, draftOn } from './ai-scripts.ts';
import { aiFors } from './data/inbox-ai.ts';
import { investorAddress } from './data/inbox-drafts.ts';
import { conversations } from './data/inbox-threads.ts';
import { C } from './inbox-scripts.ts';
import type { InboxAction } from './inbox-store.ts';
import { withDeck } from './reply-scripts.ts';
import type { State } from './seeds.ts';
import type { Action, Screen } from './store.ts';
import { forwardWen, IN_3_DAYS, investor, MONDAY_LATER, writeTo } from './write-scripts.ts';

type Journey = PrototypeJourney<State, Screen, Action>;

const view = (v: 'for-me' | 'shared' | 'maya'): InboxAction => ({ type: 'inbox-view', view: v });
const open = (id: string): InboxAction => ({ type: 'inbox-open', id });
const write = (text: string): InboxAction[] => [
  { type: 'inbox-draft', text },
  { type: 'inbox-send' },
];

/**
 * J3 with its AI (C-022): the morning sorted and drafted; Tomas's draft goes into her reply and
 * her Send sends it; Kofi's angry mail is drafted on Suggest like every kind (until the dial,
 * C-075), and goes only when she uses it and taps her own Send.
 */
const answer: Journey = {
  key: 'j3-inbox',
  title: 'prototype.jAnswer',
  base: 'ai-sort-and-draft-list',
  steps: [
    { screen: 'inbox-view', caption: 'prototype.jAnswer.shared', actions: [view('shared')] },
    { screen: 'inbox-thread', caption: 'prototype.jAnswer.sorted', actions: [open(C.tomas)] },
    {
      screen: 'inbox-thread',
      caption: 'prototype.jAnswer.hold',
      actions: [{ type: 'inbox-ai-for', id: aiFors[0]?.id ?? '', yes: true }],
    },
    {
      screen: 'inbox-thread',
      caption: 'prototype.jAnswer.use',
      actions: [{ type: 'inbox-ai-use', id: draftOn(C.tomas) }],
    },
    {
      screen: 'inbox-thread',
      caption: 'prototype.jAnswer.reply',
      actions: [{ type: 'inbox-send' }],
    },
    {
      screen: 'inbox-thread',
      caption: 'prototype.jAnswer.angry',
      actions: [{ type: 'inbox-back' }, open(A.kofi)],
    },
    {
      screen: 'inbox-thread',
      caption: 'prototype.jAnswer.angrySent',
      actions: [{ type: 'inbox-ai-use', id: draftOn(A.kofi) }, { type: 'inbox-send' }],
    },
    {
      screen: 'inbox-thread',
      caption: 'prototype.jAnswer.omar',
      actions: [{ type: 'inbox-back' }, open(C.omar)],
    },
    {
      screen: 'inbox-thread',
      caption: 'prototype.jAnswer.take',
      actions: [{ type: 'inbox-thread', id: C.omar, act: { kind: 'take' } }],
    },
    {
      screen: 'inbox-view',
      caption: 'prototype.jAnswer.snooze',
      actions: [
        { type: 'inbox-sheet', sheet: 'snooze' },
        { type: 'inbox-snooze', until: '2026-11-26T13:00:00.000Z' },
      ],
    },
    {
      screen: 'inbox-search',
      caption: 'prototype.jAnswer.search',
      actions: [
        { type: 'inbox-search' },
        { type: 'inbox-query', text: 'the investor I met at demo day' },
        { type: 'inbox-find' },
      ],
    },
    { screen: 'inbox-thread', caption: 'prototype.jAnswer.found', actions: [open(C.priya)] },
  ],
};

const teamDay: Journey = {
  key: 'j10-inbox',
  title: 'prototype.jTeamDay',
  base: 'inbox-views',
  steps: [
    { screen: 'inbox', caption: 'prototype.jTeamDay.views', actions: [] },
    { screen: 'inbox-view', caption: 'prototype.jTeamDay.forMe', actions: [view('for-me')] },
    { screen: 'inbox-thread', caption: 'prototype.jTeamDay.priya', actions: [open(C.priya)] },
    {
      // J10 step 3: from maya@ with her signature, Sam in Cc and the new deck attached.
      screen: 'inbox-thread',
      caption: 'prototype.jTeamDay.reply',
      actions: [
        ...withDeck,
        ...write(
          'Hi Priya, yes: 2.1% is monthly, on paying teams only. Shared notebooks drove most of the jump; slide 6 has the cohort table.',
        ),
      ],
    },
    { screen: 'inbox-view', caption: 'prototype.jTeamDay.shared', actions: [view('shared')] },
    { screen: 'inbox-thread', caption: 'prototype.jTeamDay.dana', actions: [open(C.dana)] },
    {
      screen: 'inbox-thread',
      caption: 'prototype.jTeamDay.note',
      actions: [
        { type: 'inbox-mode', mode: 'note' },
        { type: 'inbox-draft', text: '@' },
      ],
    },
    {
      screen: 'inbox-thread',
      caption: 'prototype.jTeamDay.mention',
      actions: [
        { type: 'inbox-mention', who: 'sam' },
        ...write('@Sam tell her the weekly export comes in January.'),
      ],
    },
    {
      screen: 'inbox-thread',
      caption: 'prototype.jTeamDay.second',
      actions: [
        { type: 'inbox-thread', id: C.dana, act: { kind: 'mate-sends' } },
        { type: 'inbox-mode', mode: 'reply' },
        ...write('Hi Dana, a Friday reminder is a lovely idea. We will add it.'),
      ],
    },
    {
      screen: 'inbox-thread',
      caption: 'prototype.jTeamDay.held',
      actions: [{ type: 'inbox-ask-cancel' }],
    },
    {
      screen: 'inbox-thread',
      caption: 'prototype.jTeamDay.reminder',
      actions: [view('for-me'), open(C.lena)],
    },
  ],
};

const SEND: InboxAction = { type: 'inbox-write-send' };
/** The first conversation she starts: the one the new email opens once it goes. */
const started = `conversation-new-${conversations.length + 1}`;

/** Maya writes to Jordan, an investor she met at demo day, whom People doesn't have (C-111, C-116). */
const toInvestor: Journey = {
  key: 'j10-investor',
  title: 'prototype.jInvestor',
  base: 'inbox-views',
  steps: [
    {
      screen: 'inbox-new',
      caption: 'prototype.jInvestor.start',
      actions: [{ type: 'inbox-new' }, ...writeTo(investorAddress)],
    },
    { screen: 'inbox-new', caption: 'prototype.jInvestor.words', actions: investor.slice(3) },
    {
      screen: 'inbox-new',
      caption: 'prototype.jInvestor.remind',
      actions: [
        { type: 'inbox-write-sheet', sheet: 'remind' },
        { type: 'inbox-write-remind', at: IN_3_DAYS },
      ],
    },
    { screen: 'inbox-thread', caption: 'prototype.jInvestor.sent', actions: [SEND] },
  ],
};

/** Wen's contract forwarded to the lawyer, its files kept, its own conversation (C-111). */
const forward: Journey = {
  key: 'j10-forward',
  title: 'prototype.jForward',
  base: 'inbox-views',
  steps: [
    { screen: 'inbox-thread', caption: 'prototype.jForward.open', actions: forwardWen.slice(0, 2) },
    { screen: 'inbox-new', caption: 'prototype.jForward.write', actions: forwardWen.slice(2) },
    { screen: 'inbox-thread', caption: 'prototype.jForward.sent', actions: [SEND] },
  ],
};

/** Monday: Jordan hasn't answered, so the email is back in For me (C-116). */
const reminderDue: Journey = {
  key: 'j10-reminder',
  title: 'prototype.jRemind',
  base: 'inbox-write-reminded',
  steps: [
    { screen: 'inbox-thread', caption: 'prototype.jRemind.sent', actions: [SEND] },
    {
      screen: 'inbox-view',
      caption: 'prototype.jRemind.monday',
      actions: [
        { type: 'inbox-toast-gone' },
        { type: 'inbox-clock', now: MONDAY_LATER },
        view('for-me'),
      ],
    },
    { screen: 'inbox-thread', caption: 'prototype.jRemind.open', actions: [open(started)] },
  ],
};

export const inboxJourneys: readonly Journey[] = [
  answer,
  teamDay,
  toInvestor,
  forward,
  reminderDue,
];
