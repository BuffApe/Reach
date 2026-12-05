/**
 * Send one email from your product (C-137), played in the prototype's app: Sources with the call
 * beside the event to copy, her Password reset with its own call, her product's resets this week
 * going out (Tomas's the last), his page saying so, the reset open in Sent, Password reset counting
 * them under Last sent, her Receipt naming the flow that already sends it, and Monthly notes, a
 * newsletter, with no call.
 */
import type { PrototypeJourney } from '@buffcore/app-shell/prototype';
import { productWeek } from './data/product-sends.ts';
import { byName } from './data/roster.ts';
import type { State } from './seeds.ts';
import type { Action, Screen } from './store.ts';

type Journey = PrototypeJourney<State, Screen, Action>;

const TOMAS = byName('Tomas Rivera')?.id ?? '';
const open = (id: string): Action[] => [{ type: 'tpl-open', id }];

const sendOne: Journey = {
  key: 'j-send-one',
  title: 'prototype.jSendOne',
  base: 'section-reaches',
  steps: [
    {
      screen: 'events',
      caption: 'prototype.jSendOne.sources',
      actions: [{ type: 'go', screen: 'events' }],
    },
    { screen: 'template', caption: 'prototype.jSendOne.template', actions: open('reset') },
    {
      screen: 'template',
      caption: 'prototype.jSendOne.sent',
      actions: [{ type: 'emails-went', send: productWeek }],
    },
    {
      screen: 'person',
      caption: 'prototype.jSendOne.person',
      actions: [{ type: 'people-open', id: TOMAS }],
    },
    {
      screen: 'inbox-thread',
      caption: 'prototype.jSendOne.inSent',
      actions: [
        { type: 'inbox-view', view: 'sent' },
        { type: 'inbox-open', id: `${productWeek.id}:${TOMAS}` },
      ],
    },
    { screen: 'template', caption: 'prototype.jSendOne.counted', actions: open('reset') },
    { screen: 'template', caption: 'prototype.jSendOne.receipt', actions: open('receipt') },
    { screen: 'template', caption: 'prototype.jSendOne.marketing', actions: open('monthly') },
  ],
};

export const sendOneJourneys: readonly Journey[] = [sendOne];
