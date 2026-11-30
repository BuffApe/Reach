/**
 * Privacy's journeys (C-042, J15): Lena, a candidate who took another job, asks to be forgotten;
 * Maya finds her, sees what Reach holds, forgets her, and a week later the forget has run with its
 * proof. Its branch keeps Lena after all. And Maya takes a copy of her whole workspace, which can be
 * downloaded for a week.
 */
import type { PrototypeJourney } from '@buffcore/app-shell/prototype';
import { LENA } from './data/privacy.ts';
import { requestId } from './privacy-store.ts';
import type { State } from './seeds.ts';
import type { Action, Screen } from './store.ts';

type Journey = PrototypeJourney<State, Screen, Action>;

const forget: Journey = {
  key: 'j-privacy-forget',
  title: 'prototype.jPrivacyForget',
  base: 'privacy',
  steps: [
    {
      screen: 'privacy',
      caption: 'prototype.jPrivacyForget.open',
      actions: [
        { type: 'go', screen: 'more' },
        { type: 'go', screen: 'privacy' },
      ],
    },
    {
      screen: 'privacy-find',
      caption: 'prototype.jPrivacyForget.find',
      actions: [
        { type: 'go', screen: 'privacy-find' },
        { type: 'privacy-query', query: 'Lena' },
      ],
    },
    {
      screen: 'privacy-person',
      caption: 'prototype.jPrivacyForget.holds',
      actions: [{ type: 'privacy-pick', id: LENA }],
    },
    {
      screen: 'privacy-person',
      caption: 'prototype.jPrivacyForget.ask',
      actions: [{ type: 'privacy-forget' }],
    },
    {
      screen: 'privacy-person',
      caption: 'prototype.jPrivacyForget.hold',
      actions: [{ type: 'privacy-confirm' }],
    },
    {
      screen: 'privacy',
      caption: 'prototype.jPrivacyForget.ran',
      actions: [{ type: 'privacy-run' }],
    },
    {
      screen: 'privacy',
      caption: 'prototype.jPrivacyForget.proof',
      // From Privacy with nothing asked before, Lena's forget is the workspace's first request.
      actions: [{ type: 'privacy-proof', id: requestId(1) }],
    },
  ],
};

const keep: Journey = {
  key: 'j-privacy-keep',
  title: 'prototype.jPrivacyKeep',
  base: 'privacy-forgetting',
  steps: [
    { screen: 'privacy-person', caption: 'prototype.jPrivacyKeep.hold', actions: [] },
    {
      screen: 'privacy-person',
      caption: 'prototype.jPrivacyKeep.kept',
      actions: [{ type: 'privacy-keep' }],
    },
    {
      screen: 'privacy',
      caption: 'prototype.jPrivacyKeep.listed',
      actions: [{ type: 'go', screen: 'privacy' }],
    },
  ],
};

const copy: Journey = {
  key: 'j-privacy-copy',
  title: 'prototype.jPrivacyCopy',
  base: 'privacy',
  steps: [
    {
      screen: 'privacy',
      caption: 'prototype.jPrivacyCopy.ask',
      actions: [{ type: 'privacy-copy', about: 'workspace' }],
    },
    {
      screen: 'privacy',
      caption: 'prototype.jPrivacyCopy.making',
      actions: [],
    },
    {
      screen: 'privacy',
      caption: 'prototype.jPrivacyCopy.ready',
      actions: [{ type: 'privacy-made', ok: true }],
    },
    {
      screen: 'privacy',
      caption: 'prototype.jPrivacyCopy.ended',
      actions: [{ type: 'privacy-expire' }],
    },
  ],
};

export const privacyJourneys: Journey[] = [forget, keep, copy];
