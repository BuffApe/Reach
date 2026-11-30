import { useShell } from '@buffcore/app-shell';
import { formatMoney } from '@buffcore/i18n';
import { useLocale } from '@buffcore/i18n/react';
import { useAction } from '@buffcore/sdk/react';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import {
  checkTopup,
  createTopup,
  getBalance,
  MIN_TOPUP_CENTS,
  TOPUP_AMOUNTS,
} from 'reach-extension/contract';
import { useEffect, useRef, useState } from 'react';
import { AddMoneyView, type AddStatus } from '../../screens/AddMoneyView.tsx';
import { openPage } from '../../screens/open-page.ts';
import { useWorkspace } from '../../screens/use-workspace.ts';

/** Where the provider's page sends her back to: this screen, with her payment's id on it. */
const BACK = '/balance/add';

/**
 * Add money (C-012): she picks an amount and pays on the provider's own page (we never draw a card
 * form). The provider sends her back here with her payment's id; this asks how it went, once, and
 * says it went through (with her new balance) or that it did not, with nothing charged.
 *
 * Only the Owner adds money (C-125, C-126): anyone else who lands here, from a link or a back, is sent to
 * Balance, which says who does. The server refuses them as well.
 */
export default function AddMoney() {
  return useWorkspace().isOwner ? <AddMoneyFor /> : <Redirect href="/balance" />;
}

function AddMoneyFor() {
  const { api } = useShell();
  const { locale } = useLocale();
  const { checkout } = useLocalSearchParams<{ checkout?: string }>();
  const start = useAction(api, createTopup, []);
  const check = useAction(api, checkTopup, [getBalance.path]);
  const [amount, setAmount] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const [paid, setPaid] = useState<{ added: number; balance: number } | null>(null);
  const [leaving, setLeaving] = useState(false);
  const asked = useRef<string | null>(null);

  // Back from the provider's page: ask how it went. Paid is done; anything else did not go through.
  useEffect(() => {
    if (!checkout || asked.current === checkout) return;
    asked.current = checkout;
    check.mutate(
      { params: { id: checkout }, body: {} },
      {
        onSuccess: (answer) =>
          answer.status === 'paid'
            ? setPaid({ added: answer.addedCents, balance: answer.balanceCents })
            : setFailed(true),
        onError: () => setFailed(true),
      },
    );
  }, [checkout, check.mutate]);

  const money = (cents: number) => formatMoney(locale, cents, 'USD');
  const status: AddStatus = paid
    ? 'done'
    : start.isPending || leaving
      ? 'paying'
      : failed
        ? 'failed'
        : 'choose';

  const onPay = () => {
    if (amount === null || start.isPending || leaving) return;
    setFailed(false);
    start.mutate(
      { body: { amountCents: amount, returnPath: BACK } },
      {
        onSuccess: (answer) => {
          if (answer.status !== 'started') return setFailed(true);
          setLeaving(true);
          openPage(answer.url);
        },
        onError: () => setFailed(true),
      },
    );
  };

  return (
    <AddMoneyView
      status={status}
      amounts={TOPUP_AMOUNTS.map((cents) => ({ id: String(cents), label: money(cents) }))}
      selected={amount === null ? undefined : String(amount)}
      minimum={money(MIN_TOPUP_CENTS)}
      load={check.isPending ? 'loading' : 'ready'}
      added={paid ? money(paid.added) : undefined}
      balance={paid ? money(paid.balance) : undefined}
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/balance'))}
      onSelect={(id) => setAmount(Number(id))}
      onPay={onPay}
      onDone={() => router.replace('/balance')}
    />
  );
}
