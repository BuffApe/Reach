/**
 * The journeys for topics, the postal address and the pages a business's own people see (C-059,
 * C-063, C-064). Topics end on one person's consent grid; the address on More; the public page
 * runs from the link in an email's footer to unsubscribing and the "you're confirmed" page.
 */
import type { PrototypeJourney } from '@buffcore/app-shell/prototype';
import { people } from './data/people.ts';
import { sampleAddress } from './data/topics.ts';
import type { State } from './seeds.ts';
import type { Action, Screen } from './store.ts';

type Journey = PrototypeJourney<State, Screen, Action>;

const go = (screen: Screen): Action[] => [{ type: 'go', screen }];
const first = people[0]?.id ?? '';

const topics: Journey = {
  key: 'j-topics',
  title: 'prototype.jTopics',
  base: 'people-in',
  steps: [
    { screen: 'people', caption: 'prototype.jTopics.people', actions: go('people') },
    { screen: 'topics', caption: 'prototype.jTopics.start', actions: go('topics') },
    {
      screen: 'topic',
      caption: 'prototype.jTopics.open',
      actions: [{ type: 'topics-open', id: 'updates' }],
    },
    {
      screen: 'topic',
      caption: 'prototype.jTopics.offers',
      actions: [{ type: 'topics-open', id: 'offers' }],
    },
    {
      screen: 'topic-add',
      caption: 'prototype.jTopics.add',
      actions: [
        { type: 'topics-add' },
        { type: 'topics-name', name: 'Beta invites' },
        { type: 'topics-about', about: 'First look at new features, a few times a year.' },
      ],
    },
    { screen: 'topic', caption: 'prototype.jTopics.added', actions: [{ type: 'topics-save' }] },
    { screen: 'limits', caption: 'prototype.jTopics.limits', actions: [{ type: 'topics-limits' }] },
    {
      screen: 'person',
      caption: 'prototype.jTopics.grid',
      actions: [{ type: 'people-open', id: first }],
    },
  ],
};

const postal: Journey = {
  key: 'j-postal',
  title: 'prototype.jPostal',
  base: 'section-more',
  steps: [
    { screen: 'more', caption: 'prototype.jPostal.more', actions: go('more') },
    { screen: 'postal', caption: 'prototype.jPostal.ask', actions: go('postal') },
    {
      screen: 'postal',
      caption: 'prototype.jPostal.saved',
      actions: [
        { type: 'topics-address', address: sampleAddress },
        { type: 'topics-address-save' },
      ],
    },
    { screen: 'more', caption: 'prototype.jPostal.back', actions: go('more') },
  ],
};

/** From the link in the footer of the update, once it has reached her. */
const preferences: Journey = {
  key: 'j-public',
  title: 'prototype.jPublic',
  base: 'public-confirmed',
  steps: [
    {
      screen: 'public-confirmed',
      caption: 'prototype.jPublic.confirmed',
      actions: [{ type: 'topics-confirm' }],
    },
    {
      screen: 'public-preferences',
      caption: 'prototype.jPublic.open',
      actions: [{ type: 'topics-public' }],
    },
    {
      screen: 'public-preferences',
      caption: 'prototype.jPublic.choose',
      actions: [{ type: 'topics-toggle', id: 'offers' }],
    },
    {
      screen: 'public-preferences',
      caption: 'prototype.jPublic.saved',
      actions: [{ type: 'topics-public-save' }],
    },
    {
      screen: 'public-preferences',
      caption: 'prototype.jPublic.spanish',
      actions: [],
      look: { locale: 'es' },
    },
    {
      screen: 'public-preferences',
      caption: 'prototype.jPublic.all',
      actions: [{ type: 'topics-public-all' }],
      look: { locale: 'en' },
    },
    {
      screen: 'person',
      caption: 'prototype.jPublic.stopped',
      actions: [{ type: 'people-open', id: first }],
    },
    {
      screen: 'public-preferences',
      caption: 'prototype.jPublic.undo',
      actions: [{ type: 'topics-public-undo' }, { type: 'go', screen: 'public-preferences' }],
    },
    {
      screen: 'public-preferences',
      caption: 'prototype.jPublic.expired',
      actions: [{ type: 'topics-public-expire' }],
    },
  ],
};

export const topicsJourneys: readonly Journey[] = [topics, postal, preferences];
