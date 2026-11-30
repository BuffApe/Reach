/**
 * Kinds of people (C-115): Lena is still New and the AI suggests Candidate; one tap takes it, Undo
 * puts New back; she picks it herself from every kind; People shows only candidates, and the inbox
 * says Candidate beside her name and shows only them.
 */
import type { PrototypeJourney } from '@buffcore/app-shell/prototype';
import type { State } from './seeds.ts';
import { LENA } from './seeds-kinds.ts';
import type { Action, Screen } from './store.ts';

type Journey = PrototypeJourney<State, Screen, Action>;

const sorting: Journey = {
  key: 'j-kinds',
  title: 'prototype.jKinds',
  base: 'kind-suggested',
  steps: [
    { screen: 'person', caption: 'prototype.jKinds.suggested', actions: [] },
    {
      screen: 'person',
      caption: 'prototype.jKinds.accepted',
      actions: [{ type: 'kinds-set', id: LENA, kind: 'candidate' }],
    },
    { screen: 'person', caption: 'prototype.jKinds.undo', actions: [{ type: 'kinds-undo' }] },
    {
      screen: 'person',
      caption: 'prototype.jKinds.pick',
      actions: [{ type: 'kinds-pick', open: true }],
    },
    {
      screen: 'person',
      caption: 'prototype.jKinds.picked',
      actions: [{ type: 'kinds-set', id: LENA, kind: 'candidate' }],
    },
    {
      screen: 'people',
      caption: 'prototype.jKinds.people',
      actions: [
        { type: 'go', screen: 'people' },
        { type: 'people-tag', tag: 'kind:candidate' },
      ],
    },
    {
      screen: 'inbox-view',
      caption: 'prototype.jKinds.inbox',
      actions: [
        { type: 'go', screen: 'inbox' },
        { type: 'inbox-view', view: 'for-me' },
        { type: 'inbox-kind', kind: 'candidate' },
      ],
    },
  ],
};

export const kindsJourneys: Journey[] = [sorting];
