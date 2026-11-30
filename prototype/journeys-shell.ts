/**
 * The journeys that move through the five sections (plan/structure.md): the tabs, More with its
 * Balance and Settings, and reading her website again from Your business. Each ends on a section
 * with its tab bar, never on a screen with no way on.
 */
import type { PrototypeJourney } from '@buffcore/app-shell/prototype';
import { site } from './data/maya.ts';
import type { State } from './seeds.ts';
import type { Action, Screen } from './store.ts';

type Journey = PrototypeJourney<State, Screen, Action>;

const go = (screen: Screen): Action[] => [{ type: 'go', screen }];

const sections: Journey = {
  key: 'sections',
  title: 'prototype.jSections',
  base: 'first-email-sent',
  steps: [
    { screen: 'people', caption: 'prototype.jSections.people', actions: go('people') },
    { screen: 'inbox', caption: 'prototype.jSections.inbox', actions: go('inbox') },
    { screen: 'reaches', caption: 'prototype.jSections.reaches', actions: go('reaches') },
    { screen: 'more', caption: 'prototype.jSections.more', actions: go('more') },
    { screen: 'home', caption: 'prototype.jSections.home', actions: go('home') },
  ],
};

const more: Journey = {
  key: 'more',
  title: 'prototype.jMore',
  base: 'section-more',
  steps: [
    { screen: 'balance', caption: 'prototype.jMore.balance', actions: go('balance') },
    { screen: 'more', caption: 'prototype.jMore.more', actions: go('more') },
    { screen: 'settings', caption: 'prototype.jMore.settings', actions: go('settings') },
    { screen: 'more', caption: 'prototype.jMore.back', actions: go('more') },
  ],
};

const reread: Journey = {
  key: 'reread',
  title: 'prototype.jReread',
  base: 'section-business',
  steps: [
    { screen: 'business', caption: 'prototype.jReread.business', actions: [] },
    { screen: 'website', caption: 'prototype.jReread.website', actions: [{ type: 'reread' }] },
    {
      screen: 'understood',
      caption: 'prototype.jReread.understood',
      actions: [{ type: 'url', url: site.url }, { type: 'read-site' }],
    },
    {
      screen: 'business',
      caption: 'prototype.jReread.done',
      actions: [{ type: 'confirm-profile' }],
    },
    { screen: 'more', caption: 'prototype.jReread.more', actions: go('more') },
  ],
};

export const shellJourneys: readonly Journey[] = [sections, more, reread];
