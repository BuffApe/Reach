/**
 * The journeys through flows, templates and layouts (C-068, C-069, C-088): what is running and a
 * flow started from a sentence; a sentence it cannot read; a flow held by an empty variable; a
 * receipt through the same engine (J8); and how her emails look.
 */
import type { PrototypeJourney } from '@buffcore/app-shell/prototype';
import { sentenceSample } from './data/flows.ts';
import type { State } from './seeds.ts';
import type { Action, Screen } from './store.ts';

type Journey = PrototypeJourney<State, Screen, Action>;

const go = (screen: Screen): Action[] => [{ type: 'go', screen }];

const flows: Journey = {
  key: 'j-flows',
  title: 'prototype.jFlows',
  base: 'section-reaches',
  steps: [
    { screen: 'reaches', caption: 'prototype.jFlows.reaches', actions: go('reaches') },
    { screen: 'flows', caption: 'prototype.jFlows.list', actions: go('flows') },
    {
      screen: 'flow',
      caption: 'prototype.jFlows.open',
      actions: [{ type: 'flows-open', id: 'welcome' }],
    },
    { screen: 'flow-people', caption: 'prototype.jFlows.people', actions: go('flow-people') },
    {
      screen: 'flow',
      caption: 'prototype.jFlows.step',
      actions: [...go('flow'), { type: 'flows-off' }, { type: 'flows-step', step: 'mail' }],
    },
    {
      screen: 'flow',
      caption: 'prototype.jFlows.edit',
      actions: [
        { type: 'flows-set', step: 'mail', key: 'line', value: 'support@lumennotes.example' },
      ],
    },
    { screen: 'flow-new', caption: 'prototype.jFlows.new', actions: [{ type: 'flows-new' }] },
    {
      screen: 'flow-new',
      caption: 'prototype.jFlows.sentence',
      actions: [{ type: 'flows-sentence', text: sentenceSample }, { type: 'flows-make' }],
    },
    {
      screen: 'flow-new',
      caption: 'prototype.jFlows.choose',
      actions: [{ type: 'flows-step', step: 'mail' }],
    },
    {
      screen: 'flow-new',
      caption: 'prototype.jFlows.duplicate',
      actions: [{ type: 'flows-duplicate-off' }],
    },
    { screen: 'flow', caption: 'prototype.jFlows.confirm', actions: [{ type: 'flows-confirm' }] },
    { screen: 'flow', caption: 'prototype.jFlows.on', actions: [{ type: 'flows-on' }] },
    {
      screen: 'flows',
      caption: 'prototype.jFlows.spanish',
      actions: go('flows'),
      look: { locale: 'es' },
    },
  ],
};

const cannot: Journey = {
  key: 'j-flow-cannot',
  title: 'prototype.jFlowCannot',
  base: 'flows-few',
  steps: [
    { screen: 'flow-new', caption: 'prototype.jFlowCannot.new', actions: [{ type: 'flows-new' }] },
    {
      screen: 'flow-new',
      caption: 'prototype.jFlowCannot.cannot',
      actions: [
        { type: 'flows-sentence', text: 'Make my customers love me.' },
        { type: 'flows-make' },
      ],
    },
    {
      screen: 'flow-new',
      caption: 'prototype.jFlowCannot.template',
      actions: [{ type: 'flows-pick', id: 'welcome' }],
    },
  ],
};

const hold: Journey = {
  key: 'j-flow-hold',
  title: 'prototype.jFlowHold',
  base: 'flows-few',
  steps: [
    { screen: 'flows', caption: 'prototype.jFlowHold.list', actions: go('flows') },
    {
      screen: 'flow',
      caption: 'prototype.jFlowHold.open',
      actions: [{ type: 'flows-open', id: 'trial' }],
    },
    {
      screen: 'flow',
      caption: 'prototype.jFlowHold.wait',
      actions: [{ type: 'flows-off' }, { type: 'flows-step', step: 'wait' }],
    },
    { screen: 'flow-people', caption: 'prototype.jFlowHold.people', actions: go('flow-people') },
    {
      screen: 'template',
      caption: 'prototype.jFlowHold.fix',
      actions: [...go('flow'), { type: 'flows-fix' }],
    },
    {
      screen: 'template',
      caption: 'prototype.jFlowHold.edit',
      actions: [{ type: 'tpl-fallback', text: 'current' }],
    },
    { screen: 'template', caption: 'prototype.jFlowHold.save', actions: [{ type: 'tpl-save' }] },
  ],
};

const unconnected: Journey = {
  key: 'j-flow-unconnected',
  title: 'prototype.jFlowUnconnected',
  base: 'flow-unconnected',
  steps: [
    { screen: 'flow', caption: 'prototype.jFlowUnconnected.open', actions: [] },
    { screen: 'flow', caption: 'prototype.jFlowUnconnected.on', actions: [{ type: 'flows-on' }] },
    { screen: 'events', caption: 'prototype.jFlowUnconnected.connect', actions: go('events') },
  ],
};

const receipt: Journey = {
  key: 'j-receipt',
  title: 'prototype.jReceipt',
  base: 'section-reaches',
  steps: [
    { screen: 'templates', caption: 'prototype.jReceipt.templates', actions: go('templates') },
    {
      screen: 'template',
      caption: 'prototype.jReceipt.open',
      actions: [{ type: 'tpl-open', id: 'receipt' }],
    },
    {
      screen: 'template',
      caption: 'prototype.jReceipt.preview',
      actions: [{ type: 'tpl-preview' }],
    },
    { screen: 'template', caption: 'prototype.jReceipt.test', actions: [{ type: 'tpl-test' }] },
    {
      screen: 'template',
      caption: 'prototype.jReceipt.edit',
      actions: [
        {
          type: 'tpl-body',
          text: 'Hi {first name}, thanks for your order. You paid {order total}. See you soon.',
        },
        { type: 'tpl-save' },
      ],
    },
    {
      screen: 'template',
      caption: 'prototype.jReceipt.back',
      actions: [{ type: 'tpl-use', n: 2 }],
    },
    { screen: 'template', caption: 'prototype.jReceipt.new', actions: [{ type: 'tpl-new' }] },
    {
      screen: 'flow',
      caption: 'prototype.jReceipt.flow',
      actions: [{ type: 'flows-open', id: 'receipt' }],
    },
  ],
};

const look: Journey = {
  key: 'j-look',
  title: 'prototype.jLook',
  base: 'section-more',
  steps: [
    { screen: 'more', caption: 'prototype.jLook.more', actions: go('more') },
    { screen: 'look', caption: 'prototype.jLook.list', actions: go('look') },
    {
      screen: 'look-item',
      caption: 'prototype.jLook.layout',
      actions: [{ type: 'look-open', id: 'layout-main' }],
    },
    {
      screen: 'look-item',
      caption: 'prototype.jLook.edit',
      actions: [
        { type: 'look-name', text: 'Lumen Notes email' },
        { type: 'look-color', color: 'soft' },
      ],
    },
    { screen: 'look-item', caption: 'prototype.jLook.saved', actions: [{ type: 'look-save' }] },
    { screen: 'look-item', caption: 'prototype.jLook.undo', actions: [{ type: 'look-undo' }] },
    {
      screen: 'look-item',
      caption: 'prototype.jLook.signature',
      actions: [{ type: 'look-open', id: 'sig-support' }],
    },
  ],
};

export const flowsJourneys: readonly Journey[] = [flows, cannot, hold, unconnected, receipt, look];
