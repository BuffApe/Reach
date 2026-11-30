/**
 * Privacy's named states (C-042), each played from the real actions on the morning after her
 * update went, so the inbox holds Lena's conversation: a copy of the workspace asked, being made,
 * ready, ended, failed, or waiting for her to sign in again; finding the person; what Reach holds
 * about Lena; "Forget Lena?"; Lena in the hold; Lena forgotten, with the ready copy that held her
 * ended and the proof; and Sam looking.
 */
import { LENA } from './data/privacy.ts';
import { type Action, type Page, reduce } from './store.ts';

export type PrivacyState =
  | 'privacy'
  | 'privacy-making'
  | 'privacy-ready'
  | 'privacy-expired'
  | 'privacy-failed'
  | 'privacy-sign-in'
  | 'privacy-find'
  | 'privacy-person'
  | 'privacy-forget'
  | 'privacy-forgetting'
  | 'privacy-forgotten'
  | 'privacy-teammate';

const G = 'prototype.group.privacy';

/** The panel's words for each state. */
export const privacyStates = [
  { key: 'privacy', label: 'prototype.state.privacy', group: G },
  { key: 'privacy-making', label: 'prototype.state.privacyMaking', group: G },
  { key: 'privacy-ready', label: 'prototype.state.privacyReady', group: G },
  { key: 'privacy-expired', label: 'prototype.state.privacyExpired', group: G },
  { key: 'privacy-failed', label: 'prototype.state.privacyFailed', group: G },
  { key: 'privacy-sign-in', label: 'prototype.state.privacySignIn', group: G },
  { key: 'privacy-find', label: 'prototype.state.privacyFind', group: G },
  { key: 'privacy-person', label: 'prototype.state.privacyPerson', group: G },
  { key: 'privacy-forget', label: 'prototype.state.privacyForget', group: G },
  { key: 'privacy-forgetting', label: 'prototype.state.privacyForgetting', group: G },
  { key: 'privacy-forgotten', label: 'prototype.state.privacyForgotten', group: G },
  { key: 'privacy-teammate', label: 'prototype.state.privacyTeammate', group: G },
] as const;

const KEYS = new Set<string>(privacyStates.map((s) => s.key));
export const isPrivacyState = (state: string): state is PrivacyState => KEYS.has(state);

const play = (page: Page, ...actions: Action[]): Page => actions.reduce(reduce, page);

const open: Action = { type: 'go', screen: 'privacy' };
const copy: Action = { type: 'privacy-copy', about: 'workspace' };
const made: Action = { type: 'privacy-made', ok: true };
/** Lena found by name and opened. */
const lena: Action[] = [
  open,
  { type: 'go', screen: 'privacy-find' },
  { type: 'privacy-query', query: 'Lena' },
  { type: 'privacy-pick', id: LENA },
];
const forget: Action[] = [...lena, { type: 'privacy-forget' }, { type: 'privacy-confirm' }];

/** The forget asked for Lena, by its ID on the page. */
export const lenaForget = (page: Page): string =>
  page.privacy.requests.find((r) => r.type === 'deletion' && r.personId === LENA)?.id ?? '';

/** `morning` is the inbox the day after her update, with Lena's conversation in it. */
export function seedPrivacy(state: PrivacyState, morning: Page): Page {
  switch (state) {
    case 'privacy':
      return play(morning, open);
    case 'privacy-making':
      return play(morning, open, copy);
    case 'privacy-ready':
      return play(morning, open, copy, made);
    case 'privacy-expired':
      return play(morning, open, copy, made, { type: 'privacy-expire' });
    case 'privacy-failed':
      return play(morning, open, copy, { type: 'privacy-made', ok: false });
    case 'privacy-sign-in':
      // Her sign-in is from this morning: a copy asks her to sign in again first.
      return play({ ...morning, privacy: { ...morning.privacy, stale: true } }, open, copy);
    case 'privacy-find':
      return play(
        morning,
        open,
        { type: 'go', screen: 'privacy-find' },
        { type: 'privacy-query', query: 'Lena H' },
      );
    case 'privacy-person':
      return play(morning, ...lena);
    case 'privacy-forget':
      return play(morning, ...lena, { type: 'privacy-forget' });
    case 'privacy-forgetting':
      return play(morning, ...forget);
    case 'privacy-forgotten': {
      const asked = play(morning, copy, made, ...forget);
      const id = lenaForget(asked);
      return play(asked, { type: 'privacy-run' }, open, { type: 'privacy-proof', id });
    }
    case 'privacy-teammate': {
      // Maya asked to forget Lena and made a copy; Sam opens Privacy on his phone.
      const asked = play(morning, copy, made, ...forget);
      return play(asked, { type: 'sendas-viewer', viewer: 'teammate' }, open);
    }
  }
}
