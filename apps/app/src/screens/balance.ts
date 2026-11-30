import { useShell } from '@buffcore/app-shell';
import { formatMoney, type T } from '@buffcore/i18n';
import { useLocale } from '@buffcore/i18n/react';
import { useRoute } from '@buffcore/sdk/react';
import { getBalance } from 'reach-extension/contract';
import type { DrawRow } from './BalanceView.tsx';
import { dayTime } from './formats.ts';

/** Shown in place of the amount until the balance has answered: never a guess at someone's money. */
const UNKNOWN = '—';

/**
 * The prepaid balance (C-012), as the chip and the balance screen read it: the money in the person's
 * language through `Intl`, how it is (fine, low, zero), and the answer itself for the screen that lists it.
 */
export function useBalance() {
  const { locale } = useLocale();
  const { api } = useShell();
  const query = useRoute(api, getBalance, {});
  const data = query.data;
  return {
    query,
    data,
    text: data ? formatMoney(locale, data.balanceCents, 'USD') : UNKNOWN,
    level: data?.level ?? 'ok',
  };
}

/** The setup's entries, which are the Owner's own: a Teammate reads them without "your". */
const SETUP = ['starter', 'site', 'firstEmail'];

/**
 * The entries in plain words: a credit adds ("+"), a draw spends ("−"), a free one says Free, and a
 * draw that reached no cent says "In the total", quiet (HOME-21). For a reader who isn't the Owner
 * (`owner`, her first name), the setup's are named for the workspace.
 */
export function drawRows(
  t: T,
  locale: string,
  entries: readonly {
    id: string;
    kind: DrawRow['kind'];
    what: string;
    cents: number;
    at: string;
  }[],
  owner?: string,
): DrawRow[] {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return entries.map((entry) => ({
    id: entry.id,
    kind: entry.kind,
    what:
      owner && SETUP.includes(entry.what)
        ? t(`app.balance.what.${entry.what}.team`, { first: owner })
        : t(`app.balance.what.${entry.what}`),
    time: dayTime(locale, entry.at, Date.now(), { time: true, timeZone: zone }),
    amount:
      entry.kind === 'free'
        ? t('app.balance.free.word')
        : entry.kind === 'draw' && entry.cents === 0
          ? t('app.balance.inTotal')
          : `${entry.kind === 'credit' ? '+' : '−'}${formatMoney(locale, entry.cents, 'USD')}`,
    ...(entry.kind === 'draw' && entry.cents === 0 ? { inTotal: true } : {}),
  }));
}
