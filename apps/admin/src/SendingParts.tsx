import { Chip } from '@buffcore/admin-shell';
import { formatDate, formatNumber } from '@buffcore/i18n';
import { useLocale, useT } from '@buffcore/i18n/react';
import type { ReactNode } from 'react';
import { levelOf, MIN_SENT, rateOf, type SendingRow, stateOf } from './sending.ts';

/** Where data goes in a sentence, so it can be marked apart from the catalog's words. */
const SLOT = '';

/**
 * A catalog sentence with one piece of data in it, such as the reason staff typed: the data is
 * the workspace's, not the catalog's, so it is marked as such (`translate="no"`).
 */
export function WithData({ text, data }: { text: (slot: string) => string; data: ReactNode }) {
  const [before, after] = text(SLOT).split(SLOT);
  return (
    <>
      {before}
      <span translate="no">{data}</span>
      {after}
    </>
  );
}

/** Numbers, rates and days as the Sending screens write them. */
export function useSendingFormat(timeZone: string) {
  const { locale } = useLocale();
  return {
    count: (n: number) => formatNumber(locale, n),
    /** Bounces to one decimal, complaints to two: their levels are 5% and 0.1%. */
    rate: (n: number, sent: number, digits: 1 | 2) =>
      formatNumber(locale, rateOf(n, sent), {
        style: 'percent',
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
      }),
    level: (rate: number) =>
      formatNumber(locale, rate, { style: 'percent', maximumFractionDigits: 1 }),
    day: (at: string, weekday = false) =>
      formatDate(locale, at, {
        month: 'short',
        day: 'numeric',
        ...(weekday ? { weekday: 'short' } : {}),
        timeZone,
      }),
    /** A day and its time: when a pause began, when a send is due. */
    when: (at: string) =>
      formatDate(locale, at, {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        timeZone,
      }),
  };
}

/**
 * A rate and its count on one line ("1.5% · 406"), so every row is one height; under `MIN_SENT`
 * sent, only the count, since a rate says nothing.
 */
export function RateCell(p: { n: number; sent: number; digits: 1 | 2; timeZone: string }) {
  const f = useSendingFormat(p.timeZone);
  if (p.sent < MIN_SENT) return <>{f.count(p.n)}</>;
  return (
    <span>
      {f.rate(p.n, p.sent, p.digits)}
      <span style={{ color: 'var(--text-muted)' }}> · {f.count(p.n)}</span>
    </span>
  );
}

/**
 * Only what needs a look gets a chip. A pause is held, not an error; over a level and still
 * sending is the one red chip. Each names its level. A healthy row says nothing.
 */
export function StateChip({ row }: { row: SendingRow }) {
  const t = useT();
  const state = stateOf(row);
  if (state === 'paused-staff')
    return (
      <Chip size="sm" tone="attention" icon="pause">
        {t('admin.reach.sending.state.pausedStaff')}
      </Chip>
    );
  if (row.pause?.by === 'rule')
    return (
      <Chip size="sm" tone="attention" icon="pause">
        {t(`admin.reach.sending.state.pausedRule.${row.pause.on}`)}
      </Chip>
    );
  if (state === 'over' || state === 'near')
    return (
      <Chip
        size="sm"
        tone={state === 'over' ? 'error' : 'attention'}
        icon={state === 'over' ? 'circle-alert' : 'triangle-alert'}
      >
        {t(`admin.reach.sending.state.${state}.${levelOf(row)}`)}
      </Chip>
    );
  return null;
}
