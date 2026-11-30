import type { RouteOutput } from '@buffcore/contracts';
import { formatMoney, type T } from '@buffcore/i18n';
import type { getInvestorUpdate } from 'flows-extension/once-contract';
import { dayTime, listOf } from './formats.ts';
import type { OnceNote, OnceViewProps } from './OnceView.tsx';
import { balanceText, type OnceGo, priceText } from './once-update-data.ts';

export type Investor = RouteOutput<typeof getInvestorUpdate>;

function numbersOf(t: T, locale: string, data: Investor): OnceViewProps['numbers'] {
  const count = new Intl.NumberFormat(locale);
  const whole = new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  });
  const row = (
    id: 'paying' | 'revenue',
    value: number,
    previous: number | undefined,
    format: Intl.NumberFormat,
  ) => ({
    id,
    label: t(`app.once.numbers.${id}`),
    value: format.format(value),
    change:
      previous === undefined
        ? t('app.once.numbers.first')
        : t(
            value < previous
              ? 'app.once.numbers.down'
              : value > previous
                ? 'app.once.numbers.change'
                : 'app.once.numbers.same',
            {
              change: format.format(Math.abs(value - previous)),
            },
          ),
  });
  if (!data.numbers) return undefined;
  return {
    title: t('app.once.numbers.title'),
    from: t('app.once.numbers.from'),
    rows: [
      row('paying', data.numbers.paying, data.previous?.paying, count),
      row(
        'revenue',
        data.numbers.revenueCents / 100,
        data.previous ? data.previous.revenueCents / 100 : undefined,
        whole,
      ),
    ],
  };
}

function noteOf(t: T, data: Investor, names: string, go: OnceGo): OnceNote | undefined {
  const owner = data.owner?.split(/\s+/)[0];
  if (data.sent)
    return {
      icon: 'check',
      title: names ? t('app.once.sent.title', { names }) : t('app.once.started.sent'),
      body: t('app.once.sent.body'),
    };
  if (data.block === 'nobody')
    return {
      icon: 'users',
      tone: 'attention',
      title: t('app.once.nobody.title'),
      body: t('app.once.nobody.body'),
    };
  if (data.block)
    return {
      icon: 'pause',
      tone: 'attention',
      title: t(`app.once.investor.${data.block}`),
      action:
        data.block === 'stripe'
          ? { label: t('app.once.stripe'), onPress: go.onStripe }
          : data.block === 'short' && data.canSend
            ? { label: t('app.once.short.action'), onPress: go.onAddMoney }
            : undefined,
    };
  if (!data.canSend)
    return {
      icon: 'lock',
      title: owner ? t('app.once.only.title', { name: owner }) : t('app.once.only.owner'),
      body: owner ? t('app.once.only.body', { name: owner }) : undefined,
    };
}

export function investorProps(
  t: T,
  locale: string,
  data: Investor,
  go: OnceGo,
  read: () => void,
): Partial<OnceViewProps> {
  const names = listOf(
    data.people.map((person) => person.name),
    locale,
  );
  const balance = balanceText(t, locale, data.balanceCents);
  const note = noteOf(t, data, names, go);
  const main = {
    note,
    numbers: numbersOf(t, locale, data),
    cost: t('app.once.cost.investor', { balance }),
    gate: t('app.once.gate.investor'),
  };
  if (data.block === 'nobody')
    return {
      ...main,
      primary: { label: t('app.once.nobody.action'), onPress: go.onPeople },
    };
  const sent = data.sent;
  return {
    ...main,
    people: { title: t('app.once.people.title'), rows: data.people },
    card: {
      title: t('app.once.card.investor'),
      subject: data.subject,
      draft: data.body,
      from: data.owner ?? undefined,
      fromAddress: data.from ?? undefined,
      people: names,
      time: sent
        ? t('app.once.card.sent', { day: dayTime(locale, sent.at, Date.now()) })
        : t('app.once.card.now'),
      cost: sent ? formatMoney(locale, sent.cents, 'USD') : priceText(t, locale, data.atMostCents),
      checks: sent ? undefined : t(data.block ? 'app.once.card.waits' : 'app.once.card.checks'),
      checksStatus: data.block ? 'held' : 'pass',
      ...(sent
        ? { secondaryLabel: t('app.once.readSent'), onSecondary: read }
        : {
            primaryLabel: t(data.canSend ? 'app.once.read' : 'app.once.readOnly'),
            onPrimary: read,
          }),
      balance: sent ? undefined : { label: t('app.card.balance'), amount: balance },
    },
  };
}

export function investorSheetProps(input: {
  t: T;
  locale: string;
  data: Investor;
  value: string;
  onChange?: (value: string) => void;
  onSend?: () => void;
  onClose: () => void;
  error?: string;
}): OnceViewProps['sheet'] {
  const { t, locale, data, value, onChange, onSend, onClose, error } = input;
  const { sent } = data;
  const name = data.people[0]?.name ?? '';
  const names = listOf(
    data.people.map((person) => person.name),
    locale,
  );
  const line = data.from ? t('app.once.sheet.from', { line: `${data.from.split('@')[0]}@` }) : null;
  const cost = sent
    ? formatMoney(locale, sent.cents, 'USD')
    : priceText(t, locale, data.atMostCents);
  return {
    subject: data.subject,
    value,
    onChange,
    onSend,
    onClose,
    summary: [
      names,
      line,
      cost,
      sent ? null : t(data.block ? 'app.once.card.waits' : 'app.once.card.checks'),
    ]
      .filter(Boolean)
      .join(' · '),
    balance: sent
      ? undefined
      : t('app.once.sheet.balance', { balance: balanceText(t, locale, data.balanceCents) }),
    block: data.block
      ? t(`app.once.investor.${data.block}`)
      : onSend && !value.trim()
        ? t('app.once.empty')
        : undefined,
    error,
    button: onSend ? t('app.once.send', { n: data.people.length, name }) : undefined,
  };
}
