/**
 * Telling her beta users something as named states (C-013 to C-016): the entry, the draft, the
 * card and each way it can stand (blocked, too many, short, scheduled, undone, sending, the
 * provider down, held, sent), the results and sending paused. Built by playing real store actions.
 */

import { busyMonth, MONTH_ON, overnight, SHORT_LEFT } from './data/ledger.ts';
import { sheet } from './data/people.ts';
import { sampleAddress } from './data/topics.ts';
import { intentSample } from './data/update.ts';
import { withSends } from './seeds-balance.ts';
import { gateNow } from './send-gate.ts';
import { type Action, type Page, reduce } from './store.ts';

export type SendState =
  | 'update-entry'
  | 'update-draft'
  | 'update-card'
  | 'update-blocked'
  | 'update-toomany'
  | 'update-short'
  | 'update-scheduled'
  | 'update-undone'
  | 'update-sending'
  | 'update-down'
  | 'update-held'
  | 'update-sent'
  | 'update-results'
  | 'update-paused'
  | 'update-paused-by-reach'
  | 'update-who'
  | 'update-skipped'
  | 'results-paused'
  | 'results-bounced';

const G = 'prototype.group.update';

/** The panel's words for each state. */
export const sendStates = [
  { key: 'update-entry', label: 'prototype.state.updateEntry', group: G },
  { key: 'update-draft', label: 'prototype.state.updateDraft', group: G },
  { key: 'update-card', label: 'prototype.state.updateCard', group: G },
  { key: 'update-blocked', label: 'prototype.state.updateBlocked', group: G },
  { key: 'update-toomany', label: 'prototype.state.updateTooMany', group: G },
  { key: 'update-short', label: 'prototype.state.updateShort', group: G },
  { key: 'update-scheduled', label: 'prototype.state.updateScheduled', group: G },
  { key: 'update-undone', label: 'prototype.state.updateUndone', group: G },
  { key: 'update-sending', label: 'prototype.state.updateSending', group: G },
  { key: 'update-down', label: 'prototype.state.updateDown', group: G },
  { key: 'update-held', label: 'prototype.state.updateHeld', group: G },
  { key: 'update-sent', label: 'prototype.state.updateSent', group: G },
  { key: 'update-results', label: 'prototype.state.updateResults', group: G },
  { key: 'update-paused', label: 'prototype.state.updatePaused', group: G },
  { key: 'update-paused-by-reach', label: 'prototype.state.updatePausedByReach', group: G },
  { key: 'update-who', label: 'prototype.state.updateWho', group: G },
  { key: 'update-skipped', label: 'prototype.state.updateSkipped', group: G },
  { key: 'results-paused', label: 'prototype.state.resultsPaused', group: G },
  { key: 'results-bounced', label: 'prototype.state.resultsBounced', group: G },
] as const;

const play = (page: Page, ...actions: Action[]): Page => actions.reduce(reduce, page);

/**
 * Her beta file brought in without its Newsletter column, before anything went: nobody from it has
 * answered, so far more than a quarter of her beta users never agreed.
 */
const noColumn = (start: Page): Page =>
  play(
    start,
    { type: 'people-key' },
    { type: 'people-signups' },
    { type: 'people-source', source: 'spreadsheet' },
    { type: 'people-file', file: sheet.file },
    { type: 'people-match', header: 'Newsletter', field: 'none' },
    { type: 'people-import' },
    { type: 'people-again' },
  );

/** A month on, with the update still to write: `left` cents before she drafts it. */
const monthLeft = (page: Page, left: number): Page => {
  const m = busyMonth(left);
  return withSends(page, m.sends, MONTH_ON);
};

/** The card, from `base` (the workspace with people in and the first email sent). */
const cardOf = (page: Page): Page =>
  play(
    page,
    { type: 'go', screen: 'reaches' },
    { type: 'send-intent', text: intentSample },
    { type: 'send-start' },
    { type: 'send-review' },
  );

/** Her address saved, so nothing blocks the main road. */
const addressed = (page: Page): Page =>
  play(
    page,
    { type: 'go', screen: 'postal' },
    { type: 'topics-address', address: sampleAddress },
    { type: 'topics-address-save' },
  );

/**
 * Scheduled while the balance covered it; overnight, sign-in codes used the cents above what it
 * needs, so at its time it is held whole.
 */
const heldOf = (page: Page): Page => {
  const scheduled = play(cardOf(addressed(monthLeft(page, SHORT_LEFT.held))), {
    type: 'send-approve',
  });
  const spare = scheduled.balance - gateNow(scheduled).cost + 1;
  const night = new Date(Date.parse(scheduled.send.at) - 7 * 3600_000).toISOString();
  const codes = overnight(scheduled.funds.milli, spare, night);
  return play(scheduled, ...codes.map((send): Action => ({ type: 'emails-went', send })), {
    type: 'send-hold',
  });
};

/** `inP` is the workspace with everyone in; `start` the one before anyone came in. */
export function seedSend(state: SendState, inP: Page, start: Page = inP): Page {
  const ready = addressed(inP);
  const card = cardOf(ready);
  const scheduled = play(card, { type: 'send-approve' });
  const sent = play(scheduled, { type: 'send-done' });
  switch (state) {
    case 'update-entry':
      return play(ready, { type: 'go', screen: 'reaches' });
    case 'update-draft':
      return play(
        ready,
        { type: 'go', screen: 'reaches' },
        { type: 'send-intent', text: intentSample },
        { type: 'send-start' },
      );
    case 'update-card':
      return card;
    case 'update-blocked':
      return cardOf(inP);
    case 'update-toomany':
      return cardOf(addressed(noColumn(start)));
    case 'update-short':
      return cardOf(addressed(monthLeft(inP, SHORT_LEFT.short)));
    case 'update-scheduled':
      return scheduled;
    case 'update-undone':
      return play(scheduled, { type: 'send-undo' });
    case 'update-sending':
      return play(card, { type: 'send-when', when: 'now' }, { type: 'send-approve' });
    case 'update-down':
      return play(scheduled, { type: 'send-outage' });
    case 'update-held':
      return heldOf(inP);
    case 'update-sent':
      return sent;
    case 'update-results':
      return play(sent, { type: 'send-results' });
    case 'update-paused':
      return play(sent, { type: 'send-bounces' }, { type: 'go', screen: 'home' });
    case 'update-paused-by-reach':
      return play(sent, { type: 'send-reach-pause' }, { type: 'go', screen: 'home' });
    case 'update-who':
      return play(card, { type: 'send-list', kind: 'recipients' });
    case 'update-skipped':
      return play(card, { type: 'send-list', kind: 'unagreed' });
    case 'results-paused':
      return play(sent, { type: 'send-bounces' });
    case 'results-bounced':
      return play(sent, { type: 'send-bounces' }, { type: 'send-list', kind: 'bounced' });
  }
}
