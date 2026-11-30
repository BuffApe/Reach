/**
 * J1's end and J4 in Maya's workspace (C-082, C-034). The starters: Home says her inbox is being
 * sorted; the two playbooks on from the first day, each with what it did; Inbox triage's week and
 * dials; Check before send's checks, made stricter; the AI switched off, and Sam's view. The
 * welcome series: she opens it, reads its second email, turns it on (her old welcome flow goes
 * off), a week on reads each email's numbers and who is next, opens the flow, and pauses it.
 */
import type { PrototypeJourney } from '@buffcore/app-shell/prototype';
import { flowIdOf } from './playbooks-flow.ts';
import type { State } from './seeds.ts';
import type { Action, Screen } from './store.ts';

type Journey = PrototypeJourney<State, Screen, Action>;

const open = (id: string): Action => ({ type: 'playbook-open', id });

const starters: Journey = {
  key: 'j-starters',
  title: 'prototype.jStarters',
  base: 'starters-home',
  steps: [
    {
      screen: 'home',
      caption: 'prototype.jStarters.home',
      actions: [{ type: 'go', screen: 'home' }],
    },
    {
      screen: 'playbooks',
      caption: 'prototype.jStarters.list',
      actions: [{ type: 'playbook-list' }],
    },
    { screen: 'playbook', caption: 'prototype.jStarters.triage', actions: [open('triage')] },
    { screen: 'playbook', caption: 'prototype.jStarters.check', actions: [open('check')] },
    {
      screen: 'limits',
      caption: 'prototype.jStarters.limit',
      actions: [
        { type: 'go', screen: 'limits' },
        { type: 'topics-limit', limit: 3 },
      ],
    },
    { screen: 'playbook', caption: 'prototype.jStarters.back', actions: [open('check')] },
    {
      screen: 'playbook',
      caption: 'prototype.jStarters.off',
      actions: [{ type: 'ai-switch', on: false }, open('triage')],
    },
    {
      screen: 'home',
      caption: 'prototype.jStarters.homeOff',
      actions: [{ type: 'go', screen: 'home' }],
    },
    {
      screen: 'playbook',
      caption: 'prototype.jStarters.sam',
      actions: [{ type: 'sendas-viewer', viewer: 'teammate' }, open('triage')],
    },
  ],
};

const welcome: Journey = {
  key: 'j-welcome',
  title: 'prototype.jWelcome',
  base: 'starters-list',
  steps: [
    {
      screen: 'playbooks',
      caption: 'prototype.jWelcome.list',
      actions: [{ type: 'playbook-list' }],
    },
    { screen: 'playbook', caption: 'prototype.jWelcome.open', actions: [open('welcome')] },
    {
      screen: 'playbook',
      caption: 'prototype.jWelcome.email',
      actions: [{ type: 'playbook-edit', step: 'mail-2' }],
    },
    {
      screen: 'playbook',
      caption: 'prototype.jWelcome.on',
      actions: [{ type: 'playbook-close-edit' }, { type: 'playbook-on' }],
    },
    { screen: 'playbook', caption: 'prototype.jWelcome.week', actions: [{ type: 'welcome-week' }] },
    {
      screen: 'flow',
      caption: 'prototype.jWelcome.flow',
      actions: [{ type: 'flows-open', id: flowIdOf('welcome') }],
    },
    {
      screen: 'playbook',
      caption: 'prototype.jWelcome.off',
      actions: [open('welcome'), { type: 'playbook-off' }],
    },
    {
      screen: 'playbook',
      caption: 'prototype.jWelcome.spanish',
      actions: [open('welcome')],
      look: { locale: 'es' },
    },
  ],
};

export const starterJourneys: readonly Journey[] = [starters, welcome];
