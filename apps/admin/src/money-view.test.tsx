import { adminCatalog } from '@buffcore/admin-shell/catalogs';
import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { expect, it, vi } from 'vitest';
import en from './i18n/en.ts';
import es from './i18n/es.json' with { type: 'json' };
import { type MoneyTotals, MoneyView, type MoneyViewProps } from './MoneyView.tsx';
import { centsOf, giveOf, refundable, retryOf, stateOf, type TopupRow, typedOf } from './money.ts';
import { WorkspacePage } from './prototype/WorkspacePage.tsx';
import { RefundDialog, type RefundDialogProps } from './RefundDialog.tsx';
import { TopupList } from './TopupList.tsx';
import { SWEEP } from './test-time.ts';
import { WorkspaceBalanceView } from './WorkspaceBalanceView.tsx';

const show = (ui: ReactNode, locale = 'en') =>
  render(
    <I18nProvider
      translator={createI18n({ catalogs: [adminCatalog, { en, es }], locale, pseudo: true })}
    >
      {ui}
    </I18nProvider>,
  );

const NOW = '2026-11-18T09:20:00Z';
const zone = 'America/New_York';
const row = (over: Partial<TopupRow>): TopupRow => ({
  id: 't1',
  workspaceId: 'w1',
  workspace: 'Kettle & Crumb',
  owner: 'Priya Raman',
  amountCents: 2000,
  status: 'paid',
  at: '2026-11-12T10:15:00Z',
  feeCents: 88,
  refundedCents: 0,
  receipt: 'https://pay.stripe.com/receipts/sample-t1',
  balanceCents: 1420,
  ...over,
});
const rows: TopupRow[] = [
  row({
    id: 'failed',
    status: 'failed',
    declined: 'card-declined',
    receipt: undefined,
    workspace: 'Quill Studio',
  }),
  row({ id: 'kettle' }),
  row({ id: 'spent', workspace: 'Harbor Bikes', amountCents: 1000, balanceCents: 0 }),
  row({
    id: 'back',
    workspace: 'Fernwood Yoga',
    amountCents: 1000,
    refundedCents: 1000,
    refundedAt: '2026-11-03T14:12:00Z',
    refundedBy: 'Rosa Medina',
  }),
  row({
    id: 'part',
    workspace: 'Juniper Coffee',
    owner: 'Ben Brandt',
    refundedCents: 500,
    refundedAt: '2026-11-17T13:00:00Z',
    refundedBy: null,
    balanceCents: 3919,
  }),
  row({ id: 'old', workspace: 'Copper Bakery', at: '2025-12-30T15:00:00Z', balanceCents: 0 }),
];
const totals: MoneyTotals = {
  paid: 6,
  paidCents: 9000,
  refundedCents: 1000,
  chargedCents: 3403,
  costCents: 2836,
  markupCents: 567,
};
const base: MoneyViewProps = {
  period: 'month',
  range: { from: '2026-11-01T04:00:00Z', to: NOW },
  timeZone: zone,
  now: NOW,
  totals,
  markup: 0.2,
  rows,
  canRefund: true,
  onPeriod: () => {},
  onOpenWorkspace: () => {},
  onOpenAudit: () => {},
  onReceipt: () => {},
  onRefund: () => {},
};

it('knows how a top-up stands, what can go back, and dollars as typed', () => {
  expect(rows.map(stateOf)).toEqual(['failed', 'paid', 'paid', 'refunded', 'part', 'paid']);
  // Never below zero: Kettle has $14.20 of its $20.00 left; Juniper has $15.00 left of it to give.
  expect(rows.map(refundable)).toEqual([0, 1420, 0, 0, 1500, 0]);
  expect([centsOf('14.2'), centsOf('14.20'), centsOf(' 14 '), centsOf('3,5')]).toEqual([
    1420, 1420, 1400, 350,
  ]);
  expect([centsOf(''), centsOf('-3'), centsOf('1.234'), centsOf('ten')]).toEqual([
    null,
    null,
    null,
    null,
  ]);
  expect([typedOf(1420), typedOf(2000), typedOf(5)]).toEqual(['14.20', '20.00', '0.05']);
  // A press gives what was typed when it can go, and nothing else: never the most by default.
  expect([giveOf('5', 1420), giveOf('14.20', 1420)]).toEqual([500, 1420]);
  expect([giveOf('20', 1420), giveOf('0', 1420), giveOf('', 1420)]).toEqual([null, null, null]);
});

it('shows a period’s totals in a named zone: taken after refunds, the cost, the markup’s base', () => {
  const { container } = show(<MoneyView {...base} />);
  expect(screen.getByText('Nov 1 to Nov 18')).toBeTruthy();
  // The zone's name is Intl's, marked as data, inside the catalog's sentence.
  expect(container.textContent).toContain('Days and times in Eastern Time.');
  expect(container.querySelector('[translate="no"]')?.textContent).toBe('Eastern Time');
  for (const text of [
    '$80.00',
    '$28.36',
    '$5.67',
    '$90.00 paid in 6 top-ups · $10.00 given back',
    '20% on top of what sends cost',
    'Workspaces spent $34.03 on emails and website reads',
  ])
    expect(screen.getByText(text)).toBeTruthy();
});

it('lists whose first, then the state with its cause or who gave it back, the amount and when', () => {
  const { container } = show(
    <TopupList rows={rows} showWorkspace timeZone={zone} now={NOW} onReceipt={() => {}} />,
  );
  const text = container.textContent ?? '';
  const at = (word: string) => text.indexOf(word);
  expect(at('Workspace')).toBeLessThan(at('State'));
  expect(at('State')).toBeLessThan(at('Amount'));
  expect(at('Amount')).toBeLessThan(at('When'));
  for (const word of [
    'Card declined',
    'Nov 3 · Rosa Medina',
    'Nov 17 · in Stripe',
    '$5.00 given back',
    // In New York's zone, and the year only when it isn't this one.
    'Nov 12, 5:15 AM',
    'Dec 30, 2025, 10:00 AM',
  ])
    expect(screen.getAllByText(word).length).toBeGreaterThan(0);
});

it('lists money given back from outside Reach: a dispute lost, and more than was left', () => {
  const { container } = show(
    <TopupList
      rows={[
        row({
          id: 'more',
          refundedCents: 2000,
          refundedAt: '2026-11-18T08:50:00Z',
          refundedBy: null,
          beyondCents: 580,
          balanceCents: 0,
        }),
        row({
          id: 'lost',
          refundedCents: 2000,
          refundedAt: '2026-11-17T13:00:00Z',
          refundedBy: null,
          lostDispute: true,
          disputeFeeCents: 1500,
        }),
      ]}
      showWorkspace
      timeZone={zone}
      now={NOW}
      onReceipt={() => {}}
    />,
  );
  // Whose the rest was: Reach's, never the workspace's below zero.
  expect(container.textContent).toContain('Nov 18 · in Stripe · Reach paid $5.80 of it');
  expect(container.textContent).toContain('Nov 17 · dispute lost · Reach paid a $15.00 fee');
  // A bank that won a dispute took it back: nobody gave it (CONSOLE-10).
  expect(screen.getAllByText('Given back')).toHaveLength(1);
  expect(screen.getByText('Taken back')).toBeTruthy();
});

it('waits on Stripe after Close: the row offers only that same press, never a new refund', () => {
  const onRefund = vi.fn();
  const onOpenAudit = vi.fn();
  const waiting = { cents: 2000, at: '2026-11-18T09:18:00Z', by: 'Rosa Medina' };
  const failed = { cents: 1000, at: '2026-11-06T16:40:00Z', by: 'Rosa Medina' };
  expect(stateOf(row({ waiting }))).toBe('waiting');
  const { container } = show(
    <TopupList
      // $20.00 waits and the balance holds it ($39.19, as Juniper's does): the press was accepted.
      rows={[
        row({ id: 'wait', waiting, balanceCents: 3919 }),
        row({ id: 'failed', refundFailed: failed }),
      ]}
      showWorkspace
      timeZone={zone}
      now={NOW}
      onReceipt={() => {}}
      onOpenAudit={onOpenAudit}
      onRefund={onRefund}
    />,
  );
  expect(screen.getByText('Waiting on Stripe')).toBeTruthy();
  expect(container.textContent).toContain('Nov 18 · Rosa Medina asked for $20.00');
  fireEvent.click(screen.getByRole('button', { name: 'Try again: refund $20.00' }));
  expect(onRefund).toHaveBeenCalledWith('wait');
  // A refund that went, then failed: back in the balance, offered again, and in the audit.
  expect(container.textContent).toContain(
    'Nov 6 · Rosa Medina’s $10.00 refund failed, so it’s back in the balance',
  );
  const refunds = within(container).getAllByRole('button', { name: /^Refund/ });
  expect(refunds.map((b) => b.textContent)).toEqual(['Refund up to $14.20']);
  fireEvent.click(screen.getByRole('button', { name: 'Open the audit log' }));
  expect(onOpenAudit).toHaveBeenCalledWith('failed');
});

it('holds what a press waiting on Stripe asked for from the workspace’s other rows (C-129)', () => {
  // $39.19 is left and $20.00 waits on another top-up: this one can give back $19.19, not $20.00.
  const held = row({ id: 'other', balanceCents: 3919, heldCents: 2000 });
  expect(refundable(held)).toBe(1919);
  expect(refundable(row({ balanceCents: 3919 }))).toBe(2000);
  show(
    <TopupList
      rows={[held]}
      showWorkspace
      timeZone={zone}
      now={NOW}
      onReceipt={() => {}}
      onRefund={() => {}}
    />,
  );
  expect(screen.getByRole('button', { name: 'Refund up to $19.19' })).toBeTruthy();
});

it('offers a waiting press its retry only while it still fits, as the sheet does (C-129)', () => {
  const waiting = { cents: 2000, at: '2026-11-18T09:18:00Z', by: 'Rosa Medina' };
  expect(retryOf(row({ waiting, balanceCents: 3919 }))).toBe(2000);
  // Money was spent since, or another press holds it: $20.00 no longer fits.
  expect(retryOf(row({ waiting, balanceCents: 1200 }))).toBeNull();
  expect(retryOf(row({ waiting, balanceCents: 3919, heldCents: 2000 }))).toBeNull();
  const { container } = show(
    <TopupList
      rows={[row({ id: 'wait', waiting, balanceCents: 1200 })]}
      showWorkspace
      timeZone={zone}
      now={NOW}
      onReceipt={() => {}}
      onRefund={() => {}}
    />,
  );
  // The row keeps its chip and its line, and offers nothing: not the retry, not a new refund.
  expect(screen.getByText('Waiting on Stripe')).toBeTruthy();
  expect(container.textContent).toContain('Rosa Medina asked for $20.00');
  expect(screen.queryByRole('button', { name: /^(Try again|Refund)/ })).toBeNull();
});

it('offers a receipt, the audit of a refund made in Reach, and a refund of what can go back', () => {
  const onRefund = vi.fn();
  const onReceipt = vi.fn();
  const onOpenAudit = vi.fn();
  const onOpenWorkspace = vi.fn();
  const { container } = show(
    <MoneyView
      {...base}
      onRefund={onRefund}
      onReceipt={onReceipt}
      onOpenAudit={onOpenAudit}
      onOpenWorkspace={onOpenWorkspace}
    />,
  );
  const button = (name: string) => within(container).getAllByRole('button', { name });
  // Kettle can give back $14.20 of its $20.00; Juniper all that is left of it.
  fireEvent.click(button('Refund up to $14.20')[0] as HTMLElement);
  fireEvent.click(button('Refund')[0] as HTMLElement);
  expect(onRefund.mock.calls).toEqual([['kettle'], ['part']]);
  expect(screen.getAllByText('Nothing left')).toHaveLength(2);
  // The amount is the link to its receipt; a failed one has none.
  const receipts = within(container).getAllByRole('link', { name: /^Stripe’s receipt for \$/ });
  expect(receipts).toHaveLength(5);
  expect(receipts[0]?.textContent).toBe('$20.00');
  // A quiet underline, in ink under the pointer and the keyboard's focus.
  const link = receipts[0] as HTMLElement;
  expect(link.style.textDecorationColor).toBe('var(--border-default)');
  fireEvent.mouseEnter(link);
  expect(link.style.textDecorationColor).toBe('currentcolor');
  fireEvent.mouseLeave(link);
  fireEvent.focus(link);
  expect(link.style.textDecorationColor).toBe('currentcolor');
  fireEvent.blur(link);
  expect(link.style.textDecorationColor).toBe('var(--border-default)');
  fireEvent.click(receipts[0] as HTMLElement);
  expect(onReceipt).toHaveBeenCalledWith('https://pay.stripe.com/receipts/sample-t1');
  // Only Reach's own refund has an audit entry; Stripe's Dashboard leaves none in Reach.
  expect(button('Open the audit log')).toHaveLength(1);
  fireEvent.click(button('Open the audit log')[0] as HTMLElement);
  expect(onOpenAudit).toHaveBeenCalledWith('back');
  // A button in a row opens only what it says, not the workspace; its keys stay in it too.
  fireEvent.keyDown(receipts[0] as HTMLElement, { key: 'Enter' });
  expect(onOpenWorkspace).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('Harbor Bikes'));
  expect(onOpenWorkspace).toHaveBeenCalledWith('w1');
});

it('tells staff who aren’t Owners why no row offers a refund', () => {
  const { container } = show(<MoneyView {...base} canRefund={false} />);
  expect(screen.getByText('Only an Owner can give money back.')).toBeTruthy();
  expect(within(container).queryAllByRole('button', { name: /^Refund/ })).toHaveLength(0);
  expect(screen.queryByText('Nothing left')).toBeNull();
});

it('says what a refund did once it worked, and lets it go', () => {
  const onDone = vi.fn();
  const done = { cents: 1420, topup: row({ refundedCents: 1420, balanceCents: 0 }) };
  const words =
    '$14.20 is on its way back to Priya Raman’s card. Kettle & Crumb’s balance is now $0.00.';
  const { unmount } = show(<MoneyView {...base} done={done} onDone={onDone} />);
  expect(screen.getByText(words)).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: /dismiss|close/i }));
  expect(onDone).toHaveBeenCalled();
  unmount();
  show(<MoneyView {...base} done={done} />);
  expect(screen.getByText(words)).toBeTruthy();
});

it('picks a period, and says so plainly when there are none', () => {
  const onPeriod = vi.fn();
  show(
    <MoneyView
      {...base}
      rows={[]}
      totals={{ ...totals, paid: 0, paidCents: 0, refundedCents: 0 }}
      onPeriod={onPeriod}
    />,
  );
  expect(screen.getByText(/No top-ups in this period/)).toBeTruthy();
  expect(screen.getByText('None paid')).toBeTruthy();
  fireEvent.change(screen.getByLabelText('Period'), { target: { value: 'week' } });
  expect(onPeriod).toHaveBeenCalledWith('week');
});

const ask = (over: Partial<RefundDialogProps>): RefundDialogProps => ({
  topup: row({
    id: 'juniper',
    workspace: 'Juniper Coffee',
    owner: 'Ben Brandt',
    balanceCents: 3919,
  }),
  amount: '20.00',
  reason: 'Closing for the winter',
  timeZone: zone,
  now: NOW,
  onAmount: () => {},
  onReason: () => {},
  onOk: () => {},
  onMissing: () => {},
  onCancel: () => {},
  ...over,
});

it('names whose card, when, that Stripe tells them, the balance after, the fee and no undo', () => {
  const onOk = vi.fn();
  show(<RefundDialog {...ask({ onOk })} />);
  expect(screen.getByText('Give money back to Juniper Coffee?')).toBeTruthy();
  expect(
    screen.getByText(
      'All of the $20.00 paid Nov 12, 5:15 AM goes back to the card Ben Brandt paid with, in 5 to 10 business days. Stripe emails Ben Brandt a receipt.',
    ),
  ).toBeTruthy();
  expect(screen.getByText('Juniper Coffee’s balance falls from $39.19 to $19.19.')).toBeTruthy();
  expect(
    screen.getByText('Stripe keeps its $0.88 fee on the payment, which Reach pays.'),
  ).toBeTruthy();
  expect(screen.getByText('Up to $20.00, what this top-up paid.')).toBeTruthy();
  expect(screen.queryByText(/can’t send/)).toBeNull();
  expect(screen.getByText(/can’t be undone/)).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Refund $20.00' }));
  expect(onOk).toHaveBeenCalledWith(2000, 'Closing for the winter');
});

it('opens on what is left, says sending stops at zero, and takes the amount and the reason', () => {
  const onOk = vi.fn();
  const onAmount = vi.fn();
  const onReason = vi.fn();
  const onMissing = vi.fn();
  const { unmount } = show(
    <RefundDialog
      {...ask({ topup: row({}), amount: '14.20', reason: '', onOk, onAmount, onReason, onMissing })}
    />,
  );
  expect(screen.getByText(/^\$14\.20 of the \$20\.00 paid Nov 12, 5:15 AM goes back/)).toBeTruthy();
  expect(screen.getByText('Kettle & Crumb’s balance falls from $14.20 to $0.00.')).toBeTruthy();
  expect(screen.getByText('Kettle & Crumb can’t send until they add money again.')).toBeTruthy();
  expect(screen.getByText('Up to $14.20, what is left of the balance.')).toBeTruthy();
  // The prompt in the field, and the note under it, which stays once staff type (CONSOLE-03).
  expect(screen.getByPlaceholderText('What they asked for, in a line.')).toBeTruthy();
  expect(screen.getByText('Only Reach’s staff read it; the audit keeps it.')).toBeTruthy();
  expect(screen.getByLabelText('Why').getAttribute('rows')).toBe('2');
  expect(screen.queryByText('Say why first.')).toBeNull();
  fireEvent.change(screen.getByLabelText('Amount in US dollars'), { target: { value: '3' } });
  expect(onAmount).toHaveBeenCalledWith('3');
  fireEvent.change(screen.getByLabelText('Why'), { target: { value: 'Closing' } });
  expect(onReason).toHaveBeenCalledWith('Closing');
  // A refund can't be undone: with no reason, Refund asks for one and gives nothing back.
  fireEvent.click(screen.getByRole('button', { name: 'Refund $14.20' }));
  expect(onOk).not.toHaveBeenCalled();
  expect(onMissing).toHaveBeenCalledOnce();
  unmount();
  show(<RefundDialog {...ask({ topup: row({}), amount: '14.20', reason: '  ', tried: true })} />);
  expect(screen.getByText('Say why first.')).toBeTruthy();
  cleanup();
  show(<RefundDialog {...ask({ topup: row({}), amount: '14.20', reason: ' Closing ', onOk })} />);
  fireEvent.click(screen.getByRole('button', { name: 'Refund $14.20' }));
  expect(onOk).toHaveBeenCalledWith(1420, 'Closing');
});

it('offers the most that can go back for more than is left, or for an amount it can’t read', () => {
  const onOk = vi.fn();
  const onAmount = vi.fn();
  const { unmount } = show(
    <RefundDialog {...ask({ topup: row({}), amount: '20', onOk, onAmount })} />,
  );
  expect(
    screen.getByText(
      'Only $14.20 is left of Kettle & Crumb’s balance, so no more than that can go back.',
    ),
  ).toBeTruthy();
  // The field says the limit once; the sheet names the payment and whose card.
  expect(
    screen.getByText(
      'It goes back from the $20.00 paid Nov 12, 5:15 AM, to the card Priya Raman paid with.',
    ),
  ).toBeTruthy();
  expect(screen.queryByText(/at most/)).toBeNull();
  // No dead red button (CONSOLE-02): OK corrects the amount to the most, and gives nothing back.
  expect(screen.queryByRole('button', { name: /^Refund/ })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Use $14.20' }));
  expect(onAmount).toHaveBeenCalledWith('14.20');
  expect(onOk).not.toHaveBeenCalled();
  unmount();
  const read = vi.fn();
  show(<RefundDialog {...ask({ amount: 'five', onAmount: read })} />);
  expect(screen.getByText('Type an amount, like 20.00.')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Use $20.00' }));
  expect(read).toHaveBeenCalledWith('20.00');
});

it('when Stripe refuses, says nothing went back, why in Reach’s words, and only closes', () => {
  const onOk = vi.fn();
  const onCancel = vi.fn();
  show(<RefundDialog {...ask({ refused: 'already-refunded', onOk, onCancel })} />);
  expect(screen.getByText('Nothing went back')).toBeTruthy();
  expect(
    screen.getByText(
      'Nothing of the $20.00 paid Nov 12, 5:15 AM went back to Ben Brandt’s card. Juniper Coffee’s balance is still $39.19.',
    ),
  ).toBeTruthy();
  // Where the balance is going once Stripe's event arrives.
  expect(
    screen.getByText(/^Stripe already gave this back, outside Reach\..+falls to \$19\.19\.$/),
  ).toBeTruthy();
  expect(screen.queryByText(/goes back to the card/)).toBeNull();
  expect(screen.queryByRole('button', { name: /^Refund/ })).toBeNull();
  // Only ways to close: the sheet's own, and Close.
  for (const close of screen.getAllByRole('button', { name: 'Close' })) fireEvent.click(close);
  expect(onCancel).toHaveBeenCalledTimes(2);
  expect(onOk).not.toHaveBeenCalled();
});

it('when Stripe doesn’t answer, says so, and retries the same amount, never the most', () => {
  const onOk = vi.fn();
  const { unmount } = show(
    <RefundDialog {...ask({ refused: 'unavailable', amount: '5.00', onOk })} />,
  );
  expect(screen.getByText('Stripe didn’t answer')).toBeTruthy();
  expect(
    screen.getByText(
      'Reach can’t tell yet if $5.00 of the $20.00 paid Nov 12, 5:15 AM went back to Ben Brandt’s card. Juniper Coffee’s balance stays $39.19 until it can.',
    ),
  ).toBeTruthy();
  expect(
    screen.getByText(/^Trying again asks Stripe for this same refund.+only this retry/),
  ).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Try again: refund $5.00' }));
  expect(onOk.mock.calls).toEqual([[500, 'Closing for the winter']]);
  unmount();
  // All of it: the payment, not "$20.00 of the $20.00".
  const all = show(<RefundDialog {...ask({ refused: 'unavailable', onOk })} />);
  expect(
    screen.getByText(/^Reach can’t tell yet if the \$20\.00 paid Nov 12, 5:15 AM went back/),
  ).toBeTruthy();
  all.unmount();
  // The press no longer fits what is left: still unknown, never "Nothing went back", and no retry.
  const less = row({ workspace: 'Juniper Coffee', owner: 'Ben Brandt', balanceCents: 1000 });
  const none = show(<RefundDialog {...ask({ refused: 'unavailable', topup: less, onOk })} />);
  expect(screen.getByText('Stripe didn’t answer')).toBeTruthy();
  expect(screen.queryByText('Nothing went back')).toBeNull();
  expect(screen.getByText(/^Reach can’t tell yet if the \$20\.00 paid/)).toBeTruthy();
  expect(
    screen.getByText(
      'Its row waits on Stripe and offers no new refund. Check it once Stripe answers, or see Operations › Status.',
    ),
  ).toBeTruthy();
  expect(screen.queryByRole('button', { name: /^Try again/ })).toBeNull();
  none.unmount();
  // An amount it can't read: what is left of the payment, which the press asked for.
  const blank = show(<RefundDialog {...ask({ refused: 'unavailable', amount: '', onOk })} />);
  expect(screen.getByText(/^Reach can’t tell yet if the \$20\.00 paid/)).toBeTruthy();
  blank.unmount();
  show(<RefundDialog {...ask({ refused: 'disputed' })} />);
  expect(screen.getByText(/^Ben Brandt’s bank is disputing this payment/)).toBeTruthy();
  expect(screen.queryByRole('button', { name: /^Try again/ })).toBeNull();
  expect(onOk).toHaveBeenCalledTimes(1);
});

it('sits on a workspace’s page as its Money tab: when first, the zone named, the refund over it', () => {
  const tab = {
    rows: [
      row({}),
      row({ id: 'x', status: 'failed', receipt: undefined }),
      row({ id: 'y', refundedCents: 2000 }),
    ],
    timeZone: zone,
    now: NOW,
    onReceipt: () => {},
    onOpenAudit: () => {},
    onRefund: () => {},
  };
  const { container, unmount } = show(
    <WorkspacePage name="Kettle & Crumb" tab="money" money={tab} />,
  );
  expect(screen.getByRole('tab', { name: 'Money', selected: true })).toBeTruthy();
  // The balance every refund is measured against leads the zone's line (CONSOLE-07).
  expect(container.textContent).toContain('Balance $14.20 · Days and times in Eastern Time.');
  expect(screen.queryByText('Workspace')).toBeNull();
  const text = container.textContent ?? '';
  expect(text.indexOf('When')).toBeLessThan(text.indexOf('State'));
  expect(screen.getByText('Failed')).toBeTruthy();
  expect(screen.getByText('Given back')).toBeTruthy();
  unmount();
  const done = { cents: 1420, topup: row({ balanceCents: 0 }) };
  const { unmount: gone } = show(
    <WorkspacePage
      name="Kettle & Crumb"
      tab="money"
      money={{ ...tab, refund: ask({}), done, onDone: () => {} }}
    />,
  );
  expect(screen.getByText('Give money back to Juniper Coffee?')).toBeTruthy();
  expect(screen.getByText(/is on its way back to Priya Raman’s card/)).toBeTruthy();
  gone();
  // Without onRefund, as for staff who aren't Owners, no row offers one.
  const { onRefund: _owner, ...staff } = tab;
  const { container: plain } = show(
    <WorkspacePage name="Kettle & Crumb" tab="money" money={{ ...staff, done }} />,
  );
  expect(within(plain).queryAllByRole('button', { name: /^Refund/ })).toHaveLength(0);
});

it('draws a refund on the Balance tab: an entry taken from the balance, and what was given back', () => {
  show(
    <WorkspaceBalanceView
      timeZone={zone}
      entries={[
        { id: 'r', kind: 'refund', what: 'refund', cents: 1420, at: NOW },
        { id: 'd', kind: 'draw', what: 'sends', cents: 580, at: '2026-11-14T08:00:00Z' },
        { id: 't', kind: 'credit', what: 'topup', cents: 2000, at: '2026-11-12T10:15:00Z' },
      ]}
    />,
  );
  expect(screen.getByText('Money given back')).toBeTruthy();
  expect(screen.getByText('−$14.20')).toBeTruthy();
  // Nothing left is held: one calm line, never a tinted box (CONSOLE-13).
  expect(screen.getByText('Nothing is left, so it can’t send until money is added.')).toBeTruthy();
  expect(document.querySelector('[role="alert"], [role="status"]')).toBeNull();
  expect(screen.getByText('Given back')).toBeTruthy();
  // $20.00 added, $5.80 spent, $14.20 given back: nothing left.
  expect(screen.getAllByText('$0.00').length).toBeGreaterThan(0);
});

it(
  'says it in Spanish, and has a catalog word for every word in en-XA',
  () => {
    const { unmount } = show(<RefundDialog {...ask({ topup: row({}), amount: '20' })} />, 'es');
    expect(
      screen.getByText(
        /^Solo quedan .+ del saldo de Kettle & Crumb, así que no se puede devolver más\.$/,
      ),
    ).toBeTruthy();
    unmount();
    // No workspace names, dates or amounts: those are the data's and Intl's, not the catalog's.
    const { container } = show(
      <TopupList
        rows={[
          row({
            workspace: 'K1',
            owner: 'Al',
            status: 'failed',
            declined: 'expired-card',
            receipt: undefined,
          }),
          row({
            id: 'k2',
            workspace: 'K2',
            owner: 'Al',
            refundedCents: 300,
            refundedAt: '2026-11-17T13:00:00Z',
            refundedBy: null,
          }),
          row({
            id: 'k3',
            workspace: 'K3',
            owner: 'Al',
            refundedCents: 2000,
            refundedAt: '2026-11-17T13:00:00Z',
            refundedBy: null,
            lostDispute: true,
            disputeFeeCents: 1500,
            beyondCents: 580,
            balanceCents: 0,
          }),
          row({
            id: 'k4',
            workspace: 'K4',
            owner: 'Al',
            waiting: { cents: 2000, at: NOW, by: 'Al' },
          }),
          row({
            id: 'k5',
            workspace: 'K5',
            owner: 'Al',
            refundFailed: { cents: 1000, at: '2026-11-06T16:40:00Z', by: 'Al' },
          }),
        ]}
        showWorkspace
        timeZone={zone}
        now={NOW}
        onReceipt={() => {}}
        onRefund={() => {}}
      />,
      'en-XA',
    );
    const text = (container.textContent ?? '').replace(
      /[A-Z][a-z]{2} \d+(, \d{4})?(, \d+:\d+ [AP]M)?/g,
      '',
    );
    expect(text.match(/\b[A-Za-z]{3,}\b/g)).toBeNull();
  },
  SWEEP,
);
