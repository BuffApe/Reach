// Money in the console (C-129): `/money`, where Reach's staff see the top-ups from every
// workspace and what Reach earns on what they spend, and a workspace's Money tab, where an Owner
// gives money back. BuffCore's Payments keeps plans and failed renewals; one-off top-ups are
// Reach's to list. Every time is in New York's zone, which the page names. Sample money; never a card.
import { markupPercent } from './data/balance.ts';
import {
  juniperTopup,
  kettleAfterEntries,
  kettleRefunded,
  kettleTopup,
  PERIODS,
  type Period,
  type TopupRec,
  topupsIn,
  topupsOf,
  totalsOf,
} from './data/console-money.ts';
import {
  kettleOutsideMoreEntries,
  topupsDisputeLost,
  topupsOutside,
  topupsOutsideMore,
  topupsRefundFailed,
  topupsWaiting,
} from './data/console-money-states.ts';
import { NOW } from './data/ledger.ts';
import { workspace } from './data/maya.ts';
import { type Scene, tap } from './scene-kit.ts';

const scene = (key: string, title: string, props: Record<string, unknown>, view = 'MoneyView') =>
  ({ key, title: `Console · ${title}`, surface: 'admin', view, props }) as Scene;

const zone = workspace.timeZone;

/** The refund sheet as staff fill it in: the amount as typed, and the reason. */
const sheet = (topup: TopupRec, amount: string, reason: string, refused?: string) => ({
  topup,
  amount,
  reason,
  ...(refused ? { refused } : {}),
  onAmount: tap,
  onReason: tap,
  onOk: tap,
  onMissing: tap,
  onCancel: tap,
});

/** A workspace's Money tab on its page (C-128's frame): its own top-ups and refunds. */
const tab = (
  key: string,
  title: string,
  rows: readonly TopupRec[],
  extra: Record<string, unknown> = {},
) =>
  scene(
    key,
    `${rows[0]?.workspace} · ${title}`,
    {
      name: rows[0]?.workspace,
      tab: 'money',
      money: {
        rows,
        timeZone: zone,
        now: NOW,
        onReceipt: tap,
        onOpenAudit: tap,
        onRefund: tap,
        ...extra,
      },
    },
    'WorkspacePage',
  );

/** `/money` for a period, for an Owner unless told otherwise. */
const page = (period: Period, extra: Record<string, unknown> = {}, list = topupsIn(period)) => ({
  period,
  range: PERIODS[period],
  timeZone: zone,
  now: NOW,
  totals: totalsOf(period),
  markup: markupPercent / 100,
  rows: list,
  canRefund: true,
  onPeriod: tap,
  onOpenWorkspace: tap,
  onOpenAudit: tap,
  onReceipt: tap,
  onRefund: tap,
  ...extra,
});

/** Dollars as staff would type them. */
const typed = (cents: number) => (cents / 100).toFixed(2);

const kettle = topupsOf(kettleTopup.workspace);
const closing = 'Moving the bakery’s emails elsewhere; Priya asked for what is left.';
const winter = 'Closing the café for the winter; asked for this week’s top-up back.';
const meant = 'Meant to add fifteen dollars, not twenty; asked for five back.';
const none = {
  paid: 0,
  paidCents: 0,
  refundedCents: 0,
  chargedCents: 0,
  costCents: 0,
  markupCents: 0,
};

export const moneyScenes: Scene[] = [
  scene('console-money', 'Money, this month', page('month')),
  scene('console-money-week', 'Money, the last 7 days, with a declined card', page('week')),
  scene('console-money-empty', 'Money, no top-ups yet', {
    ...page('month'),
    totals: none,
    rows: [],
  }),
  scene('console-money-not-owner', 'Money, for staff who aren’t Owners', {
    ...page('month'),
    canRefund: false,
  }),
  scene('console-money-refunded-outside', 'Money, a refund made in Stripe’s Dashboard', {
    ...page('month', {}, topupsIn('month', topupsOutside)),
    totals: totalsOf('month', topupsOutside),
  }),
  scene('console-money-refunded-outside-more', 'Money, more given back in Stripe than was left', {
    ...page('month', {}, topupsIn('month', topupsOutsideMore)),
    totals: totalsOf('month', topupsOutsideMore),
  }),
  scene('console-money-dispute-lost', 'Money, a dispute the bank won', {
    ...page('month', {}, topupsIn('month', topupsDisputeLost)),
    totals: totalsOf('month', topupsDisputeLost),
  }),
  scene('console-money-refund-waiting', 'Money, a refund waiting on Stripe', {
    ...page('month', {}, topupsIn('month', topupsWaiting)),
  }),
  tab('console-workspace-money', 'Money', kettle),
  tab('console-money-refund-open', 'Refund, as it opens', kettle, {
    refund: sheet(kettleTopup, typed(kettleTopup.balanceCents), ''),
  }),
  // A refund can't be undone, so Refund before saying why asks for a reason (CONSOLE-03).
  tab('console-money-refund-no-reason', 'Refund, before saying why', kettle, {
    refund: { ...sheet(kettleTopup, typed(kettleTopup.balanceCents), ''), tried: true },
  }),
  tab('console-money-refund-part', 'Refund, what is left', kettle, {
    refund: sheet(kettleTopup, typed(kettleTopup.balanceCents), closing),
  }),
  tab('console-money-refund-too-much', 'Refund, more than is left', kettle, {
    refund: sheet(kettleTopup, typed(kettleTopup.amountCents), closing),
  }),
  scene(
    'console-money-refund-all',
    'Refund, all of a top-up',
    page('month', { refund: sheet(juniperTopup, typed(juniperTopup.amountCents), winter) }),
  ),
  scene(
    'console-money-refund-some',
    'Refund, part of a top-up',
    page('month', { refund: sheet(juniperTopup, '5.00', meant) }),
  ),
  scene(
    'console-money-refund-refused',
    'Refund, Stripe already gave it back',
    page('month', {
      refund: sheet(juniperTopup, typed(juniperTopup.amountCents), winter, 'already-refunded'),
    }),
  ),
  scene(
    'console-money-refund-disputed',
    'Refund, the bank is disputing it',
    page('month', {
      refund: sheet(juniperTopup, typed(juniperTopup.amountCents), winter, 'disputed'),
    }),
  ),
  scene(
    'console-money-refund-unavailable',
    'Refund, Stripe didn’t answer',
    page('month', {
      refund: sheet(juniperTopup, typed(juniperTopup.amountCents), winter, 'unavailable'),
    }),
  ),
  tab(
    'console-workspace-money-refunded',
    'Money, one paid twice and given back',
    topupsOf('Fernwood Yoga'),
  ),
  tab(
    'console-workspace-money-refund-failed',
    'Money, a refund that failed',
    topupsRefundFailed.filter((t) => t.workspace === 'Fernwood Yoga'),
  ),
  tab('console-workspace-money-after', 'Money, what was left given back', [kettleRefunded], {
    done: { cents: kettleTopup.balanceCents, topup: kettleRefunded },
  }),
  scene(
    'console-workspace-balance-refunded',
    'Kettle & Crumb · Balance, after the refund',
    {
      name: kettleTopup.workspace,
      tab: 'balance',
      balance: { entries: kettleAfterEntries, timeZone: zone, now: NOW },
    },
    'WorkspacePage',
  ),
  scene(
    'console-workspace-balance-refunded-outside',
    'Kettle & Crumb · Balance, after more was given back in Stripe',
    {
      name: kettleTopup.workspace,
      tab: 'balance',
      balance: { entries: kettleOutsideMoreEntries, timeZone: zone, now: NOW },
    },
    'WorkspacePage',
  ),
];
