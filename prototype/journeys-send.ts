/**
 * Journey 2, "Maya tells her beta users something" (C-013 to C-016), as one road and its variants:
 * a check blocks, the balance is short, the provider is down, sending is paused.
 */
import type { PrototypeJourney } from '@buffcore/app-shell/prototype';
import { CHOSEN, minimumCents } from './data/balance.ts';
import { sampleAddress } from './data/topics.ts';
import { intentSample } from './data/update.ts';
import type { State } from './seeds.ts';
import type { Action, Screen } from './store.ts';

type Journey = PrototypeJourney<State, Screen, Action>;

const go = (screen: Screen): Action[] => [{ type: 'go', screen }];

const main: Journey = {
  key: 'j-update',
  title: 'prototype.jUpdate',
  base: 'update-entry',
  steps: [
    { screen: 'reaches', caption: 'prototype.jUpdate.entry', actions: [] },
    {
      screen: 'update',
      caption: 'prototype.jUpdate.draft',
      actions: [{ type: 'send-intent', text: intentSample }, { type: 'send-start' }],
    },
    {
      screen: 'update',
      caption: 'prototype.jUpdate.edit',
      actions: [{ type: 'send-subject', text: 'CSV export is live' }],
    },
    {
      screen: 'update-card',
      caption: 'prototype.jUpdate.card',
      actions: [{ type: 'send-review' }],
    },
    {
      screen: 'update-people',
      caption: 'prototype.jUpdate.who',
      actions: [{ type: 'send-list', kind: 'recipients' }],
    },
    {
      screen: 'update-card',
      caption: 'prototype.jUpdate.scheduled',
      actions: [...go('update-card'), { type: 'send-approve' }],
    },
    { screen: 'update-card', caption: 'prototype.jUpdate.sent', actions: [{ type: 'send-done' }] },
    {
      screen: 'results',
      caption: 'prototype.jUpdate.results',
      actions: [{ type: 'send-results' }],
    },
    {
      screen: 'update-people',
      caption: 'prototype.jUpdate.opened',
      actions: [{ type: 'send-list', kind: 'opened' }],
    },
  ],
};

const blocked: Journey = {
  key: 'j-update-blocked',
  title: 'prototype.jUpdateBlocked',
  base: 'update-blocked',
  steps: [
    { screen: 'update-card', caption: 'prototype.jUpdateBlocked.card', actions: [] },
    {
      screen: 'postal',
      caption: 'prototype.jUpdateBlocked.fix',
      actions: [{ type: 'send-fix-postal' }],
    },
    {
      screen: 'postal',
      caption: 'prototype.jUpdateBlocked.saved',
      actions: [
        { type: 'topics-address', address: sampleAddress },
        { type: 'topics-address-save' },
      ],
    },
    {
      screen: 'update-card',
      caption: 'prototype.jUpdateBlocked.back',
      actions: [{ type: 'send-review' }],
    },
  ],
};

/** A month on, receipts and codes have used her balance: too little to send the update. */
const short: Journey = {
  key: 'j-update-short',
  title: 'prototype.jUpdateShort',
  base: 'update-short',
  steps: [
    { screen: 'update-card', caption: 'prototype.jUpdateShort.card', actions: [] },
    {
      screen: 'balance-add',
      caption: 'prototype.jUpdateShort.add',
      actions: [{ type: 'funds-add' }],
    },
    {
      screen: 'balance-add',
      caption: 'prototype.jUpdateShort.paid',
      actions: [{ type: 'funds-amount', cents: CHOSEN }, { type: 'funds-pay' }],
    },
    {
      screen: 'update-card',
      caption: 'prototype.jUpdateShort.scheduled',
      actions: [...go('update-card'), { type: 'send-approve' }],
    },
    {
      screen: 'update-card',
      caption: 'prototype.jUpdateShort.sent',
      actions: [{ type: 'send-done' }],
    },
  ],
};

/** Scheduled while the balance covered it; overnight codes used some, so at its time it was held. */
const held: Journey = {
  key: 'j-update-held',
  title: 'prototype.jUpdateHeld',
  base: 'update-held',
  steps: [
    { screen: 'update-card', caption: 'prototype.jUpdateHeld.card', actions: [] },
    {
      screen: 'update-card',
      caption: 'prototype.jUpdateHeld.ready',
      actions: [
        { type: 'funds-add' },
        { type: 'funds-amount', cents: minimumCents },
        { type: 'funds-pay' },
        ...go('update-card'),
      ],
    },
    {
      screen: 'update-card',
      caption: 'prototype.jUpdateHeld.sent',
      actions: [{ type: 'send-release' }],
    },
  ],
};

const down: Journey = {
  key: 'j-update-down',
  title: 'prototype.jUpdateDown',
  base: 'update-card',
  steps: [
    {
      screen: 'update-card',
      caption: 'prototype.jUpdateDown.scheduled',
      actions: [{ type: 'send-approve' }],
    },
    {
      screen: 'update-card',
      caption: 'prototype.jUpdateDown.down',
      actions: [{ type: 'send-outage' }],
    },
    {
      screen: 'update-card',
      caption: 'prototype.jUpdateDown.back',
      actions: [{ type: 'send-recover' }],
    },
  ],
};

const paused: Journey = {
  key: 'j-update-paused',
  title: 'prototype.jUpdatePaused',
  base: 'update-sent',
  steps: [
    {
      screen: 'results',
      caption: 'prototype.jUpdatePaused.results',
      actions: [{ type: 'send-bounces' }],
    },
    {
      screen: 'update-people',
      caption: 'prototype.jUpdatePaused.list',
      actions: [{ type: 'send-list', kind: 'bounced' }],
    },
    { screen: 'home', caption: 'prototype.jUpdatePaused.home', actions: go('home') },
    { screen: 'reaches', caption: 'prototype.jUpdatePaused.entry', actions: go('reaches') },
    {
      screen: 'results',
      caption: 'prototype.jUpdatePaused.resume',
      actions: [...go('results'), { type: 'send-resume' }],
    },
  ],
};

/** J14's founder side: Reach's team paused her sending; only they resume it. */
const pausedByReach: Journey = {
  key: 'j-update-paused-by-reach',
  title: 'prototype.jUpdatePausedByReach',
  base: 'update-sent',
  steps: [
    {
      screen: 'home',
      caption: 'prototype.jUpdatePausedByReach.home',
      actions: [{ type: 'send-reach-pause' }, ...go('home')],
    },
    { screen: 'reaches', caption: 'prototype.jUpdatePausedByReach.entry', actions: go('reaches') },
    {
      screen: 'update-card',
      caption: 'prototype.jUpdatePausedByReach.card',
      actions: go('update-card'),
    },
    {
      screen: 'results',
      caption: 'prototype.jUpdatePausedByReach.results',
      actions: [...go('results'), { type: 'send-resume' }],
    },
  ],
};

export const sendJourneys: readonly Journey[] = [
  main,
  blocked,
  short,
  held,
  down,
  paused,
  pausedByReach,
];
