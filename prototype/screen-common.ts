/** What every milestone 2 screen reads from the page: its language, load state and way back. */
import { formatMoney } from '@buffcore/i18n';
import { useLocale, useT } from '@buffcore/i18n/react';
import type { Load } from '../apps/app/src/screens/PageFrame.tsx';
import { kindByName } from './kinds-store.ts';
import type { Action, Page, Screen } from './store.ts';

export type Dispatch = (action: Action) => void;

export function useCommon(page: Page, dispatch: Dispatch) {
  const t = useT();
  const { locale } = useLocale();
  const load: Load = page.net === 'slow' ? 'loading' : page.fault ? 'error' : 'ready';
  return {
    t,
    locale,
    load,
    offline: page.net === 'offline',
    onRetry: () => dispatch({ type: 'retry' }),
    go: (screen: Screen) => () => dispatch({ type: 'go', screen }),
    fmt: (n: number) => new Intl.NumberFormat(locale).format(n),
    /** Cents as money in her language, through `Intl`. */
    money: (cents: number) => formatMoney(locale, cents, 'USD'),
    /** A person's kind now, by name (C-115); none for a sender who isn't one of her people. */
    kindOf: (name: string) => kindByName(page.kinds, name),
  };
}

export type Common = ReturnType<typeof useCommon>;
