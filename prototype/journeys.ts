/**
 * The prototype's journeys: a base state and the actions from it, each step landing on a real
 * screen. They mirror `plan/journeys.md` (J1 steps 1 to 4, and what home says next); a branch that
 * matters is its own journey. Odd spreadsheet columns, people and the domain are later changes.
 */
import type { PrototypeJourney, PrototypeStep } from '@buffcore/app-shell/prototype';
import { answers, maya, site } from './data/maya.ts';
import { aiJourneys } from './journeys-ai.ts';
import { balanceJourneys } from './journeys-balance.ts';
import { briefJourneys } from './journeys-brief.ts';
import { flowsJourneys } from './journeys-flows.ts';
import { forwardJourneys } from './journeys-forward.ts';
import { founderJourneys } from './journeys-founders.ts';
import { inboxJourneys } from './journeys-inbox.ts';
import { kindsJourneys } from './journeys-kinds.ts';
import { knowsJourneys } from './journeys-knows.ts';
import { linesJourneys } from './journeys-lines.ts';
import { peopleJourneys } from './journeys-people.ts';
import { playbookJourneys } from './journeys-playbooks.ts';
import { privacyJourneys } from './journeys-privacy.ts';
import { productDataJourneys } from './journeys-product-data.ts';
import { sendJourneys } from './journeys-send.ts';
import { sendOneJourneys } from './journeys-send-one.ts';
import { sendAsJourneys } from './journeys-sendas.ts';
import { shellJourneys } from './journeys-shell.ts';
import { splitJourneys } from './journeys-split.ts';
import { startFlowsJourneys } from './journeys-start-flows.ts';
import { starterJourneys } from './journeys-starters.ts';
import { stripeJourneys } from './journeys-stripe.ts';
import { teamJourneys } from './journeys-team.ts';
import { timingJourneys } from './journeys-timing.ts';
import { topicsJourneys } from './journeys-topics.ts';
import { workspacesJourneys } from './journeys-workspaces.ts';
import type { State } from './seeds.ts';
import type { Action, Screen } from './store.ts';

type Journey = PrototypeJourney<State, Screen, Action>;
type Step = PrototypeStep<Screen, Action>;

/** The steps every way in shares, from the profile on: fix a word, send, land on home. */
const fromProfile = (key: string): Step[] => [
  {
    screen: 'understood',
    caption: `${key}.fix`,
    actions: [
      { type: 'fix-line', line: 'Notes that sort themselves, so you can find them by asking.' },
    ],
  },
  { screen: 'first-email', caption: `${key}.draft`, actions: [{ type: 'confirm-profile' }] },
  { screen: 'first-email', caption: `${key}.sent`, actions: [{ type: 'send-first-email' }] },
  { screen: 'home', caption: `${key}.home`, actions: [{ type: 'go', screen: 'home' }] },
];

const j1: Journey = {
  key: 'j1',
  title: 'prototype.j1',
  base: 'signed-out',
  steps: [
    { screen: 'website', caption: 'prototype.j1.signIn', actions: [{ type: 'provider' }] },
    {
      screen: 'understood',
      caption: 'prototype.j1.website',
      actions: [{ type: 'url', url: site.url }, { type: 'read-site' }],
    },
    ...fromProfile('prototype.j1'),
  ],
};

const emailCode: Journey = {
  key: 'j1-email-code',
  title: 'prototype.j1Code',
  base: 'signed-out',
  steps: [
    {
      screen: 'get-started',
      caption: 'prototype.j1Code.choose',
      actions: [{ type: 'choose-email' }],
    },
    {
      screen: 'get-started',
      caption: 'prototype.j1Code.code',
      actions: [{ type: 'email', email: maya.email }, { type: 'send-code' }],
    },
    {
      screen: 'website',
      caption: 'prototype.j1Code.in',
      actions: [{ type: 'code', code: maya.code }, { type: 'confirm-code' }],
    },
  ],
};

const noWebsite: Journey = {
  key: 'j1-no-website',
  title: 'prototype.j1None',
  base: 'empty',
  steps: [
    {
      screen: 'website',
      caption: 'prototype.j1None.website',
      actions: [{ type: 'go', screen: 'website' }],
    },
    {
      screen: 'questions',
      caption: 'prototype.j1None.questions',
      actions: [{ type: 'no-website' }],
    },
    {
      screen: 'understood',
      caption: 'prototype.j1None.understood',
      actions: [
        { type: 'answer', field: 'name', value: answers.name },
        { type: 'answer', field: 'what', value: answers.what },
        { type: 'answer', field: 'who', value: answers.who },
        { type: 'answer', field: 'voice', value: answers.voice },
        { type: 'finish-questions' },
      ],
    },
    ...fromProfile('prototype.j1None'),
  ],
};

const unreadable: Journey = {
  key: 'j1-unreadable',
  title: 'prototype.j1Hard',
  base: 'site-unreadable',
  steps: [
    { screen: 'questions', caption: 'prototype.j1Hard.questions', actions: [] },
    {
      screen: 'understood',
      caption: 'prototype.j1Hard.understood',
      actions: [
        { type: 'answer', field: 'name', value: answers.name },
        { type: 'finish-questions' },
      ],
    },
    ...fromProfile('prototype.j1Hard'),
  ],
};

const language: Journey = {
  key: 'language',
  title: 'prototype.language',
  base: 'site-read',
  steps: [
    { screen: 'understood', caption: 'prototype.language.one', actions: [] },
    {
      screen: 'understood',
      caption: 'prototype.language.two',
      actions: [],
      look: { locale: 'es' },
    },
    {
      screen: 'first-email',
      caption: 'prototype.language.three',
      actions: [{ type: 'confirm-profile' }],
    },
  ],
};

export const journeys: readonly Journey[] = [
  j1,
  emailCode,
  noWebsite,
  unreadable,
  language,
  ...peopleJourneys,
  ...shellJourneys,
  ...linesJourneys,
  ...inboxJourneys,
  ...knowsJourneys,
  ...aiJourneys,
  ...teamJourneys,
  ...sendAsJourneys,
  ...workspacesJourneys,
  ...stripeJourneys,
  ...kindsJourneys,
  ...forwardJourneys,
  ...splitJourneys,
  ...sendJourneys,
  ...flowsJourneys,
  ...playbookJourneys,
  ...starterJourneys,
  ...topicsJourneys,
  ...balanceJourneys,
  ...privacyJourneys,
  ...briefJourneys,
  ...founderJourneys,
  ...productDataJourneys,
  ...sendOneJourneys,
  ...timingJourneys,
  ...startFlowsJourneys,
];
