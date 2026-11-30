/** The balance and adding money: the store's page mapped onto the views (C-012). */
import { AddMoneyView } from '../apps/app/src/screens/AddMoneyView.tsx';
import { BalanceView, type DrawRow } from '../apps/app/src/screens/BalanceView.tsx';
import { emailsLeft } from '../apps/app/src/screens/rate.ts';
import { historyOf, levelOf } from './balance-store.ts';
import { amounts, minimumCents } from './data/balance.ts';
import { exactCents, fine, PER_EMAIL_CENTS, perEmail } from './data/facts.ts';
import { firstEmail, workspace } from './data/maya.ts';
import { dayAt } from './day-words.ts';
import type { Common, Dispatch } from './screen-common.ts';
import { emailOut, type Page } from './store.ts';
import { addMoney } from './workspaces-props.ts';

type Props = { page: Page; dispatch: Dispatch; c: Common };

/** The setup's entries, which are the Owner's own: a Teammate reads them without "your". */
const SETUP = ['starter', 'site', 'firstEmail'];

/**
 * The draws in plain words (HOME-21): a credit adds ("+"), a draw spends ("−"), a free one says Free,
 * and emails whose running total reached no cent on their line say "In the total", quiet. For a
 * Teammate (`owner`, the Owner's first name), the setup's are named for the workspace (PEOPLE-09).
 */
function drawsOf(page: Page, c: Common, owner?: string): DrawRow[] {
  const entries = historyOf(page);
  return entries.map((e) => {
    const time = dayAt(c.locale, e.at, true);
    const none = Boolean(e.sends) && e.cents === 0;
    return {
      id: e.id,
      kind: e.kind,
      what: e.sends
        ? c.t('app.balance.what.sends', { name: e.sends.name, n: e.sends.sent })
        : owner && SETUP.includes(e.what)
          ? c.t(`app.balance.what.${e.what}.team`, { first: owner })
          : c.t(`app.balance.what.${e.what}`),
      // An email line says what it added to the running total, and when.
      time: e.sends
        ? c.t('app.balance.line', {
            time,
            added: c.t('app.balance.about', { amount: fine(exactCents(e.sends.sent), c.locale) }),
          })
        : time,
      amount:
        e.kind === 'free'
          ? c.t('app.balance.free.word')
          : none
            ? c.t('app.balance.inTotal')
            : `${e.kind === 'credit' ? '+' : '−'}${c.money(e.cents)}`,
      ...(none ? { inTotal: true } : {}),
    };
  });
}

/**
 * Home's money (HOME-04): the balance and how it stands, its line opening the balance, and Add money
 * for the Owner, which leads Home's card at zero and follows the low hint.
 */
export function homeMoney(page: Page, c: Common, dispatch: Dispatch) {
  const add = addMoney(page, dispatch);
  return {
    balance: c.money(page.balance),
    balanceLevel: levelOf(page.balance),
    onBalance: c.go('balance'),
    ...(add.onAdd ? { onAddMoney: add.onAdd } : {}),
  };
}

export function BalanceScreen({ page, dispatch, c }: Props) {
  const sent = emailOut(page.firstEmail);
  const add = addMoney(page, dispatch);
  return (
    <BalanceView
      balance={c.money(page.balance)}
      level={levelOf(page.balance)}
      emailsLeft={emailsLeft(page.balance, PER_EMAIL_CENTS)}
      draws={drawsOf(page, c, add.owner?.first)}
      // A Teammate reads the workspace's balance by its name, not as "your" (PEOPLE-09).
      {...(add.owner ? { workspaceName: workspace.name } : {})}
      // Free sends go to the Owner's own address: a Teammate isn't told about them (C-126).
      freeLeft={
        sent && firstEmail.freeSendsLeft > 0 && !add.owner ? firstEmail.freeSendsLeft : undefined
      }
      rate={perEmail(c.locale)}
      load={c.load}
      offline={c.offline}
      onBack={c.go('more')}
      onRetry={c.onRetry}
      // Only the Owner adds money; a Teammate is told who does (C-125, C-126).
      {...add}
    />
  );
}

export function AddMoneyScreen({ page, dispatch, c }: Props) {
  const f = page.funds;
  const added = [...f.extra].reverse().find((e) => e.kind === 'credit');
  return (
    <AddMoneyView
      status={f.status}
      amounts={amounts.map((cents) => ({ id: String(cents), label: c.money(cents) }))}
      selected={f.amount === null ? undefined : String(f.amount)}
      minimum={c.money(minimumCents)}
      added={added ? c.money(added.cents) : undefined}
      balance={c.money(page.balance)}
      load={c.load}
      offline={c.offline}
      onBack={c.go('balance')}
      onRetry={c.onRetry}
      onSelect={(id) => dispatch({ type: 'funds-amount', cents: Number(id) })}
      onPay={() => dispatch({ type: 'funds-pay' })}
      onDone={() => dispatch({ type: 'funds-done' })}
    />
  );
}
