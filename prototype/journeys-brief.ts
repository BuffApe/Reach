/**
 * The morning brief (C-031, J3 step 1 and its end): Home at 8:20 AM says what needs her, what the AI
 * handled and what it cost, and that Tomas and Marcus have waited for days. She answers Tomas from
 * the AI's draft (her own Send sends it), then Marcus in her own words, and Home shows nothing at
 * risk; See all opens For me. Every number on the way is the inbox's and the record's own.
 */
import type { PrototypeJourney } from '@buffcore/app-shell/prototype';
import type { State } from './seeds.ts';
import { answerMarcus, answerTomas, home } from './seeds-brief.ts';
import type { Action, Screen } from './store.ts';

type Journey = PrototypeJourney<State, Screen, Action>;

const brief: Journey = {
  key: 'j-brief',
  title: 'prototype.jBrief',
  base: 'brief',
  steps: [
    { screen: 'home', caption: 'prototype.jBrief.home', actions: [home] },
    {
      screen: 'inbox-thread',
      caption: 'prototype.jBrief.tomas',
      actions: answerTomas.slice(0, 1),
    },
    {
      screen: 'inbox-thread',
      caption: 'prototype.jBrief.tomasSent',
      actions: answerTomas.slice(1),
    },
    { screen: 'home', caption: 'prototype.jBrief.after', actions: [home] },
    { screen: 'inbox-thread', caption: 'prototype.jBrief.marcus', actions: answerMarcus },
    { screen: 'home', caption: 'prototype.jBrief.clear', actions: [home] },
    {
      screen: 'inbox-view',
      caption: 'prototype.jBrief.forMe',
      actions: [{ type: 'inbox-view', view: 'for-me' }],
    },
  ],
};

export const briefJourneys: readonly Journey[] = [brief];
