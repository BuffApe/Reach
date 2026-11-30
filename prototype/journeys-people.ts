/**
 * Milestone 2's journeys (J1 steps 5 and 6): bring people in and connect her own address. The happy
 * path, plus the branches that matter: a spreadsheet with odd columns, a domain that isn't found
 * yet, Stripe, events, and skipping the domain. Asking those who haven't answered waits until an
 * ask can send (PEOPLE-02).
 */
import type { PrototypeJourney } from '@buffcore/app-shell/prototype';
import { badSheet, domain, people, sheet } from './data/people.ts';
import type { State } from './seeds.ts';
import type { Action, Screen } from './store.ts';

type Journey = PrototypeJourney<State, Screen, Action>;

const first = people[0]?.id ?? '';
const where = 'Our beta sign-up page';

const spreadsheet: Journey = {
  key: 'j1-people',
  title: 'prototype.jPeople',
  base: 'first-email-sent',
  steps: [
    {
      screen: 'home',
      caption: 'prototype.jPeople.home',
      actions: [{ type: 'go', screen: 'home' }],
    },
    { screen: 'import', caption: 'prototype.jPeople.next', actions: [{ type: 'next' }] },
    {
      screen: 'import-file',
      caption: 'prototype.jPeople.source',
      actions: [{ type: 'people-source', source: 'spreadsheet' }],
    },
    {
      screen: 'import-file',
      caption: 'prototype.jPeople.file',
      actions: [{ type: 'people-file', file: sheet.file }],
    },
    {
      screen: 'import-file',
      caption: 'prototype.jPeople.fix',
      actions: [{ type: 'people-match', header: 'Joined', field: 'signedUp' }],
    },
    {
      screen: 'import-review',
      caption: 'prototype.jPeople.review',
      actions: [{ type: 'people-review' }],
    },
    {
      screen: 'import-review',
      caption: 'prototype.jPeople.answer',
      // The ones who left it blank stay "haven't answered": she never says yes for them.
      actions: [{ type: 'people-where', where }],
    },
    {
      screen: 'import-review',
      caption: 'prototype.jPeople.done',
      actions: [{ type: 'people-import' }],
    },
    {
      screen: 'people',
      caption: 'prototype.jPeople.list',
      actions: [{ type: 'go', screen: 'people' }],
    },
    {
      screen: 'person',
      caption: 'prototype.jPeople.person',
      actions: [{ type: 'people-open', id: first }],
    },
    {
      screen: 'people',
      caption: 'prototype.jPeople.back',
      actions: [{ type: 'go', screen: 'people' }],
    },
  ],
};

const badFile: Journey = {
  key: 'j1-bad-spreadsheet',
  title: 'prototype.jBad',
  base: 'import-start',
  steps: [
    {
      screen: 'import-file',
      caption: 'prototype.jBad.file',
      actions: [
        { type: 'people-source', source: 'spreadsheet' },
        { type: 'people-file', file: badSheet.file },
      ],
    },
    {
      screen: 'import-file',
      caption: 'prototype.jBad.pick',
      actions: [{ type: 'people-match', header: 'Contact', field: 'email' }],
    },
    {
      screen: 'import-review',
      caption: 'prototype.jBad.review',
      actions: [{ type: 'people-review' }],
    },
    {
      screen: 'import-review',
      caption: 'prototype.jBad.unsure',
      actions: [{ type: 'people-answer', answer: 'unsure' }, { type: 'people-import' }],
    },
    {
      screen: 'people',
      caption: 'prototype.jBad.people',
      actions: [{ type: 'go', screen: 'people' }],
    },
  ],
};

const stripe: Journey = {
  key: 'j1-stripe',
  title: 'prototype.jStripe',
  base: 'import-start',
  steps: [
    {
      screen: 'stripe',
      caption: 'prototype.jStripe.source',
      actions: [{ type: 'people-source', source: 'stripe' }],
    },
    {
      screen: 'stripe',
      caption: 'prototype.jStripe.opening',
      actions: [{ type: 'stripe-open' }],
    },
    {
      screen: 'stripe',
      caption: 'prototype.jStripe.connect',
      actions: [{ type: 'stripe-connect' }],
    },
    {
      screen: 'import-review',
      caption: 'prototype.jStripe.review',
      actions: [{ type: 'stripe-seen' }, { type: 'people-review' }],
    },
    {
      screen: 'import-review',
      caption: 'prototype.jStripe.done',
      actions: [{ type: 'people-import' }],
    },
    {
      screen: 'people',
      caption: 'prototype.jStripe.people',
      actions: [{ type: 'go', screen: 'people' }],
    },
  ],
};

const events: Journey = {
  key: 'j1-events',
  title: 'prototype.jEvents',
  base: 'import-start',
  steps: [
    {
      screen: 'events',
      caption: 'prototype.jEvents.source',
      actions: [{ type: 'people-source', source: 'events' }],
    },
    { screen: 'events', caption: 'prototype.jEvents.key', actions: [{ type: 'people-key' }] },
    { screen: 'events', caption: 'prototype.jEvents.test', actions: [{ type: 'people-test' }] },
    {
      screen: 'people',
      caption: 'prototype.jEvents.people',
      actions: [{ type: 'go', screen: 'people' }],
    },
  ],
};

const connect: Journey = {
  key: 'j1-domain',
  title: 'prototype.jDomain',
  base: 'imported-home',
  steps: [
    { screen: 'domain', caption: 'prototype.jDomain.next', actions: [{ type: 'next' }] },
    {
      screen: 'domain',
      caption: 'prototype.jDomain.records',
      actions: [{ type: 'domain-name', name: domain.name }, { type: 'domain-start' }],
    },
    { screen: 'domain', caption: 'prototype.jDomain.ready', actions: [{ type: 'domain-check' }] },
    {
      screen: 'more',
      caption: 'prototype.jDomain.done',
      actions: [{ type: 'go', screen: 'more' }],
    },
    {
      screen: 'home',
      caption: 'prototype.jDomain.home',
      actions: [{ type: 'go', screen: 'home' }],
    },
  ],
};

const notYet: Journey = {
  key: 'j1-domain-not-found',
  title: 'prototype.jNotYet',
  base: 'imported-home',
  steps: [
    { screen: 'domain', caption: 'prototype.jNotYet.next', actions: [{ type: 'next' }] },
    {
      screen: 'domain',
      caption: 'prototype.jNotYet.records',
      actions: [{ type: 'domain-name', name: domain.slowName }, { type: 'domain-start' }],
    },
    { screen: 'domain', caption: 'prototype.jNotYet.waiting', actions: [{ type: 'domain-check' }] },
    { screen: 'domain', caption: 'prototype.jNotYet.wrong', actions: [{ type: 'domain-check' }] },
    { screen: 'domain', caption: 'prototype.jNotYet.ready', actions: [{ type: 'domain-check' }] },
    {
      screen: 'more',
      caption: 'prototype.jNotYet.done',
      actions: [{ type: 'go', screen: 'more' }],
    },
    {
      screen: 'home',
      caption: 'prototype.jNotYet.home',
      actions: [{ type: 'go', screen: 'home' }],
    },
  ],
};

const skip: Journey = {
  key: 'j1-domain-skip',
  title: 'prototype.jSkip',
  base: 'imported-home',
  steps: [
    { screen: 'domain', caption: 'prototype.jSkip.next', actions: [{ type: 'next' }] },
    { screen: 'more', caption: 'prototype.jSkip.skip', actions: [{ type: 'domain-skip' }] },
    { screen: 'home', caption: 'prototype.jSkip.home', actions: [{ type: 'go', screen: 'home' }] },
  ],
};

export const peopleJourneys: readonly Journey[] = [
  spreadsheet,
  badFile,
  stripe,
  events,
  connect,
  notYet,
  skip,
];
