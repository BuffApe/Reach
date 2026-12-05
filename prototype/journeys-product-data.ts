/**
 * Your product's data in every email (C-135), played in the prototype's app: her product's last
 * events with what each carried, the event to copy and what each starts; a template of her own
 * that uses an order's facts, with a fallback for one variable and the picker; her receipt flow's
 * Send step picking it, which asks for the flow to be turned on again; and Sources once it is.
 */
import type { PrototypeJourney } from '@buffcore/app-shell/prototype';
import type { State } from './seeds.ts';
import type { Action, Screen } from './store.ts';

type Journey = PrototypeJourney<State, Screen, Action>;

const go = (screen: Screen): Action[] => [{ type: 'go', screen }];

const productData: Journey = {
  key: 'j-product-data',
  title: 'prototype.jData',
  base: 'section-reaches',
  steps: [
    { screen: 'events', caption: 'prototype.jData.sources', actions: go('events') },
    {
      screen: 'template',
      caption: 'prototype.jData.write',
      actions: [
        { type: 'tpl-new' },
        { type: 'tpl-name', text: 'Thanks for your order' },
        { type: 'tpl-purpose', purpose: 'transactional' },
        { type: 'tpl-subject', text: 'Your order {order}' },
        { type: 'tpl-body', text: 'Thanks for your order, {first name}. You paid {order total}.' },
      ],
    },
    {
      screen: 'template',
      caption: 'prototype.jData.fallback',
      actions: [{ type: 'tpl-fallback', name: 'first name', text: 'there' }],
    },
    { screen: 'template', caption: 'prototype.jData.save', actions: [{ type: 'tpl-save' }] },
    {
      screen: 'flow',
      caption: 'prototype.jData.flow',
      actions: [
        { type: 'flows-open', id: 'receipt' },
        { type: 'flows-off' },
        { type: 'flows-step', step: 'mail' },
        { type: 'flows-set', step: 'mail', key: 'template', value: 'mine-1' },
      ],
    },
    {
      screen: 'flow',
      caption: 'prototype.jData.again',
      actions: [{ type: 'flows-step-close' }],
    },
    { screen: 'flow', caption: 'prototype.jData.on', actions: [{ type: 'flows-on' }] },
    { screen: 'events', caption: 'prototype.jData.starts', actions: go('events') },
  ],
};

export const productDataJourneys: readonly Journey[] = [productData];
