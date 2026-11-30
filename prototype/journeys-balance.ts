/**
 * The journeys through the prepaid balance (C-012): running low, running out, adding money; and a
 * payment that fails once. Each ends on the balance, with the tab bar under it.
 */
import type { PrototypeJourney } from '@buffcore/app-shell/prototype';
import { CHOSEN } from './data/balance.ts';
import { draftEntry, lowMonth, zeroMonth } from './data/ledger.ts';
import { type SendRec, updateSend } from './data/sends.ts';
import type { State } from './seeds.ts';
import type { Action, Screen } from './store.ts';

type Journey = PrototypeJourney<State, Screen, Action>;

const go = (screen: Screen): Action[] => [{ type: 'go', screen }];

/** Sends from the model going out: each joins the running total, and its line the history. */
const went = (sends: readonly SendRec[]): Action[] =>
  sends.map((send): Action => ({ type: 'emails-went', send }));

/** A month on: her draft and update, then the month's receipts and codes (as `ledger.ts` has it). */
const month: Action[] = [
  { type: 'funds-draft', at: draftEntry.at },
  ...went([updateSend]),
  ...went(lowMonth),
];
/** The rest of the month: receipts and codes keep going until nothing is left. */
const toZero: Action[] = went(zeroMonth);

const runOut: Journey = {
  key: 'j-balance',
  title: 'prototype.jBalance',
  base: 'section-balance',
  steps: [
    { screen: 'balance', caption: 'prototype.jBalance.ok', actions: go('balance') },
    {
      screen: 'balance',
      caption: 'prototype.jBalance.low',
      actions: month,
    },
    {
      screen: 'balance',
      caption: 'prototype.jBalance.zero',
      actions: toZero,
    },
    { screen: 'balance-add', caption: 'prototype.jBalance.add', actions: [{ type: 'funds-add' }] },
    {
      screen: 'balance-add',
      caption: 'prototype.jBalance.amount',
      actions: [{ type: 'funds-amount', cents: CHOSEN }],
    },
    { screen: 'balance-add', caption: 'prototype.jBalance.done', actions: [{ type: 'funds-pay' }] },
    { screen: 'balance', caption: 'prototype.jBalance.back', actions: [{ type: 'funds-done' }] },
  ],
};

const fails: Journey = {
  key: 'j-balance-failed',
  title: 'prototype.jBalanceFail',
  base: 'balance-add',
  steps: [
    {
      screen: 'balance-add',
      caption: 'prototype.jBalanceFail.amount',
      actions: [{ type: 'funds-amount', cents: CHOSEN }],
    },
    {
      screen: 'balance-add',
      caption: 'prototype.jBalanceFail.failed',
      actions: [{ type: 'funds-fail' }],
    },
    {
      screen: 'balance-add',
      caption: 'prototype.jBalanceFail.done',
      actions: [{ type: 'funds-pay' }],
    },
  ],
};

export const balanceJourneys: readonly Journey[] = [runOut, fails];
