/**
 * The AI's screens in More. Its dial (C-075, J3's other ways): from More to the cautious start,
 * sales leads moved to Ask first and Tomas's thread with "Send to Tomas", angry messages locked,
 * and on to what it did. Its record (C-032): the week it sorted and drafted, a payout notice it
 * filed put back and opened in the inbox, then the AI switched off at the top of The AI, Tomas's
 * thread with its sort and waiting draft still there, and on again. Nothing it did is undone by
 * the switch, and nothing in the record was sent by the AI.
 */
import type { PrototypeJourney } from '@buffcore/app-shell/prototype';
import { C } from './inbox-ids.ts';
import type { State } from './seeds.ts';
import { PAYOUT_SORT } from './seeds-ai.ts';
import type { Action, Screen } from './store.ts';

type Journey = PrototypeJourney<State, Screen, Action>;

const dial: Journey = {
  key: 'j-ai-dial',
  title: 'prototype.jAiDial',
  base: 'ai-dial',
  steps: [
    {
      screen: 'more',
      caption: 'prototype.jAiDial.more',
      actions: [{ type: 'go', screen: 'more' }],
    },
    { screen: 'ai', caption: 'prototype.jAiDial.list', actions: [{ type: 'go', screen: 'ai' }] },
    {
      screen: 'ai',
      caption: 'prototype.jAiDial.open',
      actions: [{ type: 'ai-dial-open', kind: 'sales-lead' }],
    },
    {
      screen: 'ai',
      caption: 'prototype.jAiDial.ask',
      actions: [{ type: 'ai-dial-set', kind: 'sales-lead', setting: 'ask' }],
    },
    { screen: 'ai', caption: 'prototype.jAiDial.moved', actions: [{ type: 'ai-dial-close' }] },
    {
      screen: 'inbox-thread',
      caption: 'prototype.jAiDial.thread',
      actions: [{ type: 'inbox-open', id: C.tomas }],
    },
    {
      screen: 'ai',
      caption: 'prototype.jAiDial.locked',
      actions: [
        { type: 'go', screen: 'ai' },
        { type: 'ai-dial-open', kind: 'angry' },
      ],
    },
    {
      screen: 'ai-record',
      caption: 'prototype.jAiDial.record',
      actions: [{ type: 'ai-dial-close' }, { type: 'go', screen: 'ai-record' }],
    },
  ],
};

const record: Journey = {
  key: 'j-ai-record',
  title: 'prototype.jAiRecord',
  base: 'ai-record',
  steps: [
    {
      screen: 'ai-record',
      caption: 'prototype.jAiRecord.week',
      actions: [{ type: 'go', screen: 'ai-record' }],
    },
    {
      screen: 'ai-record',
      caption: 'prototype.jAiRecord.back',
      actions: [{ type: 'ai-put-back', id: PAYOUT_SORT }],
    },
    {
      screen: 'inbox-thread',
      caption: 'prototype.jAiRecord.open',
      actions: [{ type: 'inbox-open', id: 'conversation-ledgerly-payout' }],
    },
    {
      screen: 'ai-record',
      caption: 'prototype.jAiRecord.record',
      actions: [{ type: 'go', screen: 'ai-record' }],
    },
    {
      screen: 'ai',
      caption: 'prototype.jAiRecord.off',
      actions: [
        { type: 'go', screen: 'ai' },
        { type: 'ai-switch', on: false },
      ],
    },
    {
      screen: 'inbox-thread',
      caption: 'prototype.jAiRecord.offThread',
      actions: [{ type: 'inbox-open', id: C.tomas }],
    },
    {
      screen: 'ai-record',
      caption: 'prototype.jAiRecord.offRecord',
      actions: [{ type: 'go', screen: 'ai-record' }],
    },
    {
      screen: 'ai',
      caption: 'prototype.jAiRecord.on',
      actions: [
        { type: 'go', screen: 'ai' },
        { type: 'ai-switch', on: true },
      ],
    },
  ],
};

export const aiJourneys: readonly Journey[] = [dial, record];
