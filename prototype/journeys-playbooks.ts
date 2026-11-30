/**
 * J4, steps 1 and 4, in Maya's workspace (C-033): she opens a ready-made playbook in Reaches (the
 * welcome series, which took in the first-week check-in, PLAY-06), sees its recipe with its words
 * filled in, reads its third email whole and turns it on (the recipe she sees is what runs); a week
 * on its numbers are there and on Home, and she turns it off. Then a playbook another founder
 * shared, by its link; one from a sentence; a sentence Reach can't read, which asks what starts it;
 * and a pick that can't turn on yet: Trial ended's month off, with nobody asked about offers.
 */
import type { PrototypeJourney } from '@buffcore/app-shell/prototype';
import { playbookSentence, shared, unreadableSentence } from './data/playbooks-own.ts';
import type { State } from './seeds.ts';
import type { Action, Screen } from './store.ts';

type Journey = PrototypeJourney<State, Screen, Action>;

const said = (text: string): Action[] => [
  { type: 'playbook-sentence-new' },
  { type: 'playbook-sentence', text },
  { type: 'playbook-make' },
];

const playbook: Journey = {
  key: 'j-playbook',
  title: 'prototype.jPlaybook',
  base: 'section-reaches',
  steps: [
    {
      screen: 'reaches',
      caption: 'prototype.jPlaybook.reaches',
      actions: [{ type: 'go', screen: 'reaches' }],
    },
    {
      screen: 'playbooks',
      caption: 'prototype.jPlaybook.list',
      actions: [{ type: 'playbook-list' }],
    },
    {
      screen: 'playbook',
      caption: 'prototype.jPlaybook.open',
      actions: [{ type: 'playbook-open', id: 'welcome' }],
    },
    {
      screen: 'playbook',
      caption: 'prototype.jPlaybook.email',
      actions: [{ type: 'playbook-edit', step: 'mail-3' }],
    },
    {
      screen: 'playbook',
      caption: 'prototype.jPlaybook.on',
      actions: [{ type: 'playbook-close-edit' }, { type: 'playbook-on' }],
    },
    {
      screen: 'playbook',
      caption: 'prototype.jPlaybook.week',
      actions: [{ type: 'welcome-week' }],
    },
    {
      screen: 'home',
      caption: 'prototype.jPlaybook.home',
      actions: [{ type: 'go', screen: 'home' }],
    },
    {
      screen: 'playbook',
      caption: 'prototype.jPlaybook.off',
      actions: [{ type: 'playbook-open', id: 'welcome' }, { type: 'playbook-off' }],
    },
    {
      screen: 'playbook',
      caption: 'prototype.jPlaybook.link',
      actions: [{ type: 'playbook-shared-new' }, { type: 'playbook-link', text: shared.link }],
    },
    {
      screen: 'playbook',
      caption: 'prototype.jPlaybook.shared',
      actions: [{ type: 'playbook-link-open' }],
    },
    {
      screen: 'playbook',
      caption: 'prototype.jPlaybook.sentence',
      actions: said(playbookSentence),
    },
    {
      screen: 'playbook',
      caption: 'prototype.jPlaybook.trigger',
      actions: said(unreadableSentence),
    },
    {
      screen: 'playbook',
      caption: 'prototype.jPlaybook.cannot',
      actions: [
        { type: 'playbook-open', id: 'trial-ending' },
        { type: 'playbook-choose', step: 'offer', option: 'month' },
      ],
    },
    {
      screen: 'playbooks',
      caption: 'prototype.jPlaybook.spanish',
      actions: [{ type: 'playbook-list' }],
      look: { locale: 'es' },
    },
  ],
};

export const playbookJourneys: readonly Journey[] = [playbook];
