import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { SideRail } from '../../../../design/components/SideRail.tsx';
import { entriesOf, levelOf, noFunds, reduceFunds } from '../../../../prototype/balance-store.ts';
import { blank, type Page, reduce } from '../../../../prototype/store.ts';
import en from '../i18n/en.ts';
import es from '../i18n/es.json' with { type: 'json' };
import { AddMoneyView, type AddMoneyViewProps } from './AddMoneyView.tsx';
import { BalanceView, type BalanceViewProps } from './BalanceView.tsx';
import { HomeView } from './HomeView.tsx';
import { emailsLeft } from './rate.ts';
import { ShellAddMoneyView, ShellBalanceView } from './shell-views.tsx';
import { SizeProvider } from './size.tsx';

function show(ui: ReactNode, locale: 'en' | 'es' = 'en') {
  const translator = createI18n({ catalogs: [{ en, es }], locale });
  return render(
    <I18nProvider translator={translator}>
      <SizeProvider size="phone">{ui}</SizeProvider>
    </I18nProvider>,
  );
}

const noop = () => {};
const tap = (words: string) => fireEvent.click(screen.getByText(words));

const balance: BalanceViewProps = {
  balance: '$1.99',
  freeLeft: 5,
  rate: '$0.0001',
  draws: [
    { id: 'a', what: 'Reading your website', time: 'Nov 14', amount: '−$0.01', kind: 'draw' },
    { id: 'b', what: 'Your first email to yourself', time: 'Nov 14', amount: 'Free', kind: 'free' },
  ],
  onBack: noop,
  onAdd: noop,
};

describe('BalanceView', () => {
  it('shows what is left, what it costs in one line, what is free, and the recent draws as content', () => {
    show(<BalanceView {...balance} />);
    // One card (HOME-08): the figure, the price in one line, the free sends in its foot.
    expect(screen.getByText('Balance')).toBeTruthy();
    expect(screen.getByText('$1.99')).toBeTruthy();
    expect(
      screen.getByText('About $0.0001 an email, our cost plus 20%. No monthly fee.'),
    ).toBeTruthy();
    expect(screen.getByText('5 free sends to yourself left')).toBeTruthy();
    // Recent, with the running-total rule said once under it.
    expect(screen.getByText('Recent')).toBeTruthy();
    expect(screen.getByText('Reading your website')).toBeTruthy();
    expect(screen.getByText('−$0.01')).toBeTruthy();
    expect(screen.getByText('Free')).toBeTruthy();
    expect(
      screen.getByText('Emails add up; a cent leaves each time the total reaches one.'),
    ).toBeTruthy();
    expect(screen.queryByText(/test mode/i)).toBeNull();
  });

  it('says one free send in the singular, and leaves out Recent when nothing is listed', () => {
    show(<BalanceView {...balance} freeLeft={1} draws={[]} />);
    expect(screen.getByText('1 free send to yourself left')).toBeTruthy();
    expect(screen.queryByText('Recent')).toBeNull();
  });

  it('says "In the total", quiet, on a line that reached no cent (HOME-21)', () => {
    show(
      <BalanceView
        {...balance}
        draws={[
          {
            id: 'c',
            what: 'Login code: 22 emails',
            time: 'Nov 18, 2:43 AM · about $0.0026',
            amount: 'In the total',
            kind: 'draw',
            inTotal: true,
          },
        ]}
      />,
    );
    expect(screen.getByText('In the total')).toBeTruthy();
    expect(screen.getByText('Nov 18, 2:43 AM · about $0.0026')).toBeTruthy();
  });

  it('adds money from its one button', () => {
    const onAdd = vi.fn();
    show(<BalanceView {...balance} onAdd={onAdd} />);
    tap('Add money');
    expect(onAdd).toHaveBeenCalledOnce();
  });

  it('gives a heads-up when it is running low, with about how many emails are left', () => {
    const first = show(<BalanceView {...balance} balance="$0.40" level="low" emailsLeft={3300} />);
    expect(screen.getByText('Running low: about 3,300 emails left')).toBeTruthy();
    first.unmount();
    show(<BalanceView {...balance} balance="$0.40" level="low" />);
    expect(screen.getByText('Your balance is running low')).toBeTruthy();
  });

  it('stops clearly at zero, and says what still works', () => {
    show(<BalanceView {...balance} balance="$0.00" level="zero" />);
    expect(screen.getByText('Sending is paused until you add money')).toBeTruthy();
    expect(
      screen.getByText('People who opted out stay out, and mail to you still arrives.'),
    ).toBeTruthy();
    expect(screen.queryByText(/STOP/)).toBeNull();
  });

  it('tells someone who can’t add money that sending is paused, and who adds it', () => {
    const { onAdd: _owners, ...read } = balance;
    show(
      <BalanceView
        {...read}
        balance="$0.00"
        level="zero"
        owner={{ name: 'Maya Torres', first: 'Maya', hue: 32 }}
      />,
    );
    expect(screen.getByText('Sending is paused')).toBeTruthy();
    expect(screen.getByText('Maya, the Owner, adds money to this workspace.')).toBeTruthy();
  });

  it('says it in Spanish', () => {
    show(<BalanceView {...balance} balance="$0.00" level="zero" />, 'es');
    expect(screen.getByText('Los envíos están en pausa hasta que agregues dinero')).toBeTruthy();
    expect(screen.getByText('Te quedan 5 envíos gratis para ti')).toBeTruthy();
  });
});

const add: AddMoneyViewProps = {
  status: 'choose',
  amounts: [
    { id: '1000', label: '$10.00' },
    { id: '2000', label: '$20.00' },
  ],
  minimum: '$10.00',
  onBack: noop,
  onSelect: noop,
  onPay: noop,
  onDone: noop,
};

describe('AddMoneyView', () => {
  it('says the minimum, and waits for an amount', () => {
    const onSelect = vi.fn();
    show(<AddMoneyView {...add} onSelect={onSelect} />);
    expect(screen.getByText('Pick an amount. The minimum is $10.00.')).toBeTruthy();
    expect(screen.getByText('Choose an amount')).toBeTruthy();
    tap('$20.00');
    expect(onSelect).toHaveBeenCalledWith('2000');
  });

  it("pays on the provider's own page, never a card form of ours", () => {
    const onPay = vi.fn();
    show(<AddMoneyView {...add} selected="2000" onPay={onPay} />);
    expect(screen.getByText(/Stripe's own secure page/)).toBeTruthy();
    expect(screen.queryByLabelText(/card number/i)).toBeNull();
    tap('Pay $20.00');
    expect(onPay).toHaveBeenCalledOnce();
  });

  it('names the amount chosen on Pay, as its chip says it, and none the list doesn’t hold', () => {
    const first = show(<AddMoneyView {...add} selected="1000" />);
    expect(screen.getByText('Pay $10.00')).toBeTruthy();
    first.unmount();
    show(<AddMoneyView {...add} selected="999" />);
    expect(screen.getByText('Choose an amount')).toBeTruthy();
  });

  it('says it is opening the provider’s page', () => {
    show(<AddMoneyView {...add} status="paying" selected="2000" />);
    expect(screen.getByText("Opening Stripe's secure page")).toBeTruthy();
  });

  it("says the payment didn't go through, that nothing was charged, and offers another try", () => {
    const onPay = vi.fn();
    show(<AddMoneyView {...add} status="failed" selected="2000" onPay={onPay} />);
    expect(screen.getByText("That payment didn't go through")).toBeTruthy();
    expect(screen.getByText(/Nothing was charged/)).toBeTruthy();
    tap('Try $20.00 again');
    expect(onPay).toHaveBeenCalledOnce();
  });

  it('says it went through, with the new balance, and goes back', () => {
    const onDone = vi.fn();
    show(
      <AddMoneyView
        {...add}
        status="done"
        selected="2000"
        added="$20.00"
        balance="$21.98"
        onDone={onDone}
      />,
    );
    expect(screen.getByText('$20.00 added')).toBeTruthy();
    expect(screen.getByText('$21.98')).toBeTruthy();
    expect(screen.getByText('It’s yours to spend.')).toBeTruthy();
    expect(screen.queryByText('Added')).toBeNull();
    tap('Back to your balance');
    expect(onDone).toHaveBeenCalledOnce();
  });
});

describe('the money on Home (HOME-04)', () => {
  const home = {
    name: 'Maya',
    today: 'Friday, December 18',
    balance: '$0.40',
    siteRead: true,
    emailSent: true,
    next: 'update' as const,
    onBalance: noop,
    onNext: noop,
  };

  it('leads with the low hint and a quiet Add money, keeping the step’s own action', () => {
    const onAddMoney = vi.fn();
    const onBalance = vi.fn();
    show(<HomeView {...home} balanceLevel="low" onAddMoney={onAddMoney} onBalance={onBalance} />);
    expect(screen.getByText('Running low')).toBeTruthy();
    expect(screen.getByText('Next: tell your beta users something')).toBeTruthy();
    // The balance is said once, in the lead line.
    expect(screen.getAllByText('$0.40')).toHaveLength(1);
    tap('Add money');
    expect(onAddMoney).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: 'Balance $0.40. Running low' }));
    expect(onBalance).toHaveBeenCalledOnce();
  });

  it('at zero, leads with the pause and Add money as the one action; the step waits, quiet', () => {
    const onAddMoney = vi.fn();
    const onNext = vi.fn();
    show(
      <HomeView
        {...home}
        balance="$0.00"
        balanceLevel="zero"
        onAddMoney={onAddMoney}
        onNext={onNext}
      />,
    );
    expect(screen.getByText('Your balance is $0.00, so sending is paused')).toBeTruthy();
    expect(screen.getByText('Next: tell your beta users something')).toBeTruthy();
    expect(screen.queryByText(/Write one line/)).toBeNull();
    expect(screen.queryByText('Write the update')).toBeNull();
    expect(screen.queryByText('Sending paused')).toBeNull();
    tap('Add money');
    expect(onAddMoney).toHaveBeenCalledOnce();
    expect(onNext).not.toHaveBeenCalled();
  });

  it('for someone who can’t add money, says it is paused and keeps the way to the balance', () => {
    const onBalance = vi.fn();
    const first = show(
      <HomeView
        {...home}
        owner={false}
        balance="$0.00"
        balanceLevel="zero"
        onBalance={onBalance}
      />,
    );
    expect(screen.getByText('The balance is $0.00, so sending is paused')).toBeTruthy();
    expect(screen.queryByText('Add money')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Balance $0.00' }));
    expect(onBalance).toHaveBeenCalledOnce();
    first.unmount();
    // Low, with no way to add: the hint stays at the card's foot.
    show(<HomeView {...home} owner={false} balanceLevel="low" />);
    expect(screen.getByText('Running low')).toBeTruthy();
    expect(screen.queryByText('Add money')).toBeNull();
  });

  it('leaves the bounce pause to lead when sending is paused for that too', () => {
    show(
      <HomeView
        {...home}
        balance="$0.00"
        balanceLevel="zero"
        onAddMoney={noop}
        paused={{ title: 'Sending is paused', action: 'See why' }}
      />,
    );
    expect(screen.getByText('Sending is paused')).toBeTruthy();
    expect(screen.getByText('Sending paused')).toBeTruthy();
    expect(screen.queryByText('Add money')).toBeNull();
  });
});

describe('the balance inside the shell', () => {
  it('shows the balance with the tab bar, and adding money as a task without it', () => {
    const first = show(<ShellBalanceView {...balance} onSelect={noop} />);
    expect(screen.getByText('Balance')).toBeTruthy();
    first.unmount();
    show(<ShellAddMoneyView {...add} balance="$1.98" onSelect={noop} />);
    // A task (HOME-09): Close at the start, the amounts first, and no tab bar under it.
    expect(screen.getByRole('button', { name: 'Close' })).toBeTruthy();
    expect(screen.getByText('$20.00')).toBeTruthy();
    expect(screen.queryByText('Reaches')).toBeNull();
  });

  it('says at the rail’s foot on a computer when it runs low (HOME-04)', () => {
    const translator = createI18n({ catalogs: [{ en, es }], locale: 'en' });
    const onBalance = vi.fn();
    render(
      <I18nProvider translator={translator}>
        <SizeProvider size="desktop">
          <SideRail
            business="Lumen Notes"
            groups={[]}
            current="home"
            width="wide"
            balanceLabel="Balance"
            balance="$0.40"
            balanceHint="Running low"
            onBalance={onBalance}
          />
        </SizeProvider>
      </I18nProvider>,
    );
    expect(screen.getByText('Running low')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Balance $0.40. Running low' }));
    expect(onBalance).toHaveBeenCalledOnce();
  });

  it('passes how it stands from the balance to the rail', () => {
    const translator = createI18n({ catalogs: [{ en, es }], locale: 'en' });
    render(
      <I18nProvider translator={translator}>
        <SizeProvider size="desktop">
          <ShellBalanceView {...balance} balance="$0.00" level="zero" onSelect={noop} />
        </SizeProvider>
      </I18nProvider>,
    );
    expect(screen.getByText('Sending paused')).toBeTruthy();
  });
});

describe('about how many emails are left', () => {
  it('rounds to two figures, so it reads as the estimate it is', () => {
    expect(emailsLeft(40)).toBe(3300);
    expect(emailsLeft(194)).toBe(16000);
    expect(emailsLeft(0)).toBe(0);
    expect(emailsLeft(40, 0.012)).toBe(3300);
  });
});

describe('the balance in the prototype', () => {
  const sent: Page = { ...blank, screen: 'balance', balance: 198, profile: null };
  const play = (page: Page, ...actions: Parameters<typeof reduce>[1][]) =>
    actions.reduce(reduce, page);

  it('moves from fine to low to zero as emails reach each cent of the running total', () => {
    expect(levelOf(198)).toBe('ok');
    expect(levelOf(40)).toBe('low');
    expect(levelOf(0)).toBe('zero');
    // 83 emails come to 0.996 of a cent: nothing leaves yet; the 84th reaches a cent, and it does.
    const at = '2026-11-18T09:20:00Z';
    const codes = (id: string, sent: number) =>
      ({ type: 'funds-emails', id, name: 'Login code', sent, at }) as const;
    const some = play(sent, codes('a', 83));
    expect(some.balance).toBe(198);
    const one = play(some, codes('b', 1));
    expect(one.balance).toBe(197);
    const zero = play(one, codes('c', 100_000));
    expect(zero.balance).toBe(0);
    // Newest first: each line takes the cents the total reached on it, then the starter credit.
    expect(entriesOf(zero.funds, false, false).map((e) => e.cents)).toEqual([197, 1, 0, 200]);
  });

  it('adds money once an amount is chosen and paid, and lists it first', () => {
    const paid = play(
      sent,
      { type: 'funds-add' },
      { type: 'funds-amount', cents: 2000 },
      { type: 'funds-pay' },
    );
    expect(paid.screen).toBe('balance-add');
    expect(paid.balance).toBe(2198);
    expect(paid.funds.status).toBe('done');
    expect(entriesOf(paid.funds, true, true)[0]?.what).toBe('topup');
    expect(play(paid, { type: 'funds-done' }).screen).toBe('balance');
  });

  it('does not pay without an amount, and nothing is charged when it fails or there is no connection', () => {
    expect(play(sent, { type: 'funds-pay' }).balance).toBe(198);
    const failed = play(sent, { type: 'funds-amount', cents: 2000 }, { type: 'funds-fail' });
    expect(failed.funds.status).toBe('failed');
    expect(failed.balance).toBe(198);
    const offline = reduceFunds({ ...noFunds, amount: 1000 }, { type: 'funds-pay' }, 198, true);
    expect(offline.funds.status).toBe('failed');
    expect(offline.cents).toBe(198);
  });
});
