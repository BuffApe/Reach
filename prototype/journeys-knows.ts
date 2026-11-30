/**
 * The journey through What Reach knows (C-030): from More to the list, one thing, changing it,
 * erasing it and taking it back, then adding a fact and a document. It ends on the list.
 */
import type { PrototypeJourney } from '@buffcore/app-shell/prototype';
import { NEW_SEAT_CENTS, pricing } from './data/knows.ts';
import type { State } from './seeds.ts';
import type { Action, Screen } from './store.ts';

type Journey = PrototypeJourney<State, Screen, Action>;

const go = (screen: Screen): Action[] => [{ type: 'go', screen }];

const seeWhatItKnows: Journey = {
  key: 'j-knows',
  title: 'prototype.jKnows',
  base: 'section-more',
  steps: [
    { screen: 'more', caption: 'prototype.jKnows.more', actions: go('more') },
    { screen: 'knows', caption: 'prototype.jKnows.list', actions: go('knows') },
    {
      screen: 'knows-item',
      caption: 'prototype.jKnows.item',
      actions: [{ type: 'knows-open', id: 'price' }],
    },
    { screen: 'knows-item', caption: 'prototype.jKnows.edit', actions: [{ type: 'knows-edit' }] },
    {
      screen: 'knows-item',
      caption: 'prototype.jKnows.saved',
      actions: [{ type: 'knows-draft', text: pricing(NEW_SEAT_CENTS) }, { type: 'knows-save' }],
    },
    { screen: 'knows', caption: 'prototype.jKnows.erase', actions: [{ type: 'knows-erase' }] },
    { screen: 'knows-item', caption: 'prototype.jKnows.undo', actions: [{ type: 'knows-undo' }] },
    {
      screen: 'knows-fact',
      caption: 'prototype.jKnows.fact',
      actions: [{ type: 'knows-fact-open' }],
    },
    {
      screen: 'knows-item',
      caption: 'prototype.jKnows.added',
      actions: [
        { type: 'knows-fact', text: 'We are closed on public holidays.' },
        { type: 'knows-fact-save' },
      ],
    },
    {
      screen: 'knows',
      caption: 'prototype.jKnows.document',
      actions: [{ type: 'knows-document' }],
    },
  ],
};

export const knowsJourneys: readonly Journey[] = [seeWhatItKnows];
