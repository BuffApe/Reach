/**
 * Keep Google Workspace for some inboxes (C-117): her domain gets its mail at Google, so keeping
 * it is picked first, with her own and Sam's inbox staying there; then Google's steps one at a
 * time, the route first (Reach as a mail server, then only hello@ and support@ routed to it), a
 * test mail sent back because the routing setting isn't saved yet, the fix, the test through, and
 * last, hello@ and support@ freed up at Google, so none of their mail ever bounces. Nothing at her
 * domain's records changes.
 */
import type { PrototypeJourney } from '@buffcore/app-shell/prototype';
import { elsewhere } from './data/domain-receive.ts';
import type { State } from './seeds.ts';
import type { Action, Screen } from './store.ts';

type Journey = PrototypeJourney<State, Screen, Action>;

const keepGoogle: Journey = {
  key: 'j-keep-google',
  title: 'prototype.jSplit',
  base: 'domain-ready',
  steps: [
    {
      screen: 'domain',
      caption: 'prototype.jSplit.choose',
      actions: [
        { type: 'go', screen: 'domain' },
        { type: 'domain-name', name: elsewhere.name },
      ],
    },
    {
      screen: 'domain',
      caption: 'prototype.jSplit.host',
      actions: [{ type: 'domain-split-start' }],
    },
    {
      screen: 'domain',
      caption: 'prototype.jSplit.route',
      actions: [{ type: 'domain-split-step', step: 1 }],
    },
    {
      screen: 'domain',
      caption: 'prototype.jSplit.sent',
      actions: [{ type: 'domain-split-send' }],
    },
    {
      screen: 'domain',
      caption: 'prototype.jSplit.failed',
      actions: [{ type: 'domain-split-look' }],
    },
    {
      screen: 'domain',
      caption: 'prototype.jSplit.again',
      actions: [{ type: 'domain-split-send' }],
    },
    {
      screen: 'domain',
      caption: 'prototype.jSplit.free',
      actions: [{ type: 'domain-split-look' }],
    },
    {
      screen: 'domain',
      caption: 'prototype.jSplit.works',
      actions: [{ type: 'domain-split-freed' }],
    },
  ],
};

export const splitJourneys: Journey[] = [keepGoogle];
