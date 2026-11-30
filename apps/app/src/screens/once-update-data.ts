import type { RouteOutput } from '@buffcore/contracts';
import { formatMoney, type T } from '@buffcore/i18n';
import type { getPlaybookUpdate } from 'flows-extension/once-contract';
import type { OnceNote, OnceViewProps } from './OnceView.tsx';

type Update = RouteOutput<typeof getPlaybookUpdate>;
export interface OnceGo {
  onUpdate: (id: string, page?: 'card' | 'results') => void;
  onPostal: () => void;
  onSending: () => void;
  onPeople: () => void;
  onStripe: () => void;
  onAddMoney: () => void;
}

export const balanceText = (t: T, locale: string, cents: number | null) =>
  cents === null ? t('app.once.balanceUnknown') : formatMoney(locale, cents, 'USD');

export const priceText = (t: T, locale: string, cents: number) =>
  t('app.cost.atMost', { amount: formatMoney(locale, cents, 'USD') });

function whatWaits(update: Update) {
  const { card } = update;
  if (card.paused) return 'paused';
  if (card.address === null) return 'postal';
  if (card.cost.shortCents > 0) return 'short';
  if (!card.ready || !update.address) return 'checks';
  return null;
}

function noteOf(
  t: T,
  update: Update,
  go: OnceGo,
  addMoney: boolean,
  locale: string,
): OnceNote | undefined {
  const status = update.started?.status;
  if (status)
    return {
      icon: status === 'sent' ? 'check' : status === 'draft' ? 'pen-line' : 'clock',
      title: t(`app.once.started.${status}`),
    };
  if (update.waiting)
    return {
      icon: 'clock',
      title: t('app.once.waiting.title'),
      body: t('app.once.waiting.body', { subject: update.waiting.subject }),
    };
  const attention = { icon: 'pause', tone: 'attention' } as const;
  switch (whatWaits(update)) {
    case 'postal':
      return {
        ...attention,
        icon: 'triangle-alert',
        title: t('app.gate.postal'),
        body: t('app.gate.postal.blocked'),
        action: { label: t('app.gate.postal.fix'), onPress: go.onPostal },
      };
    case 'paused':
      return {
        ...attention,
        title: t('app.once.paused.title'),
        body: t('app.once.paused.body'),
        action: { label: t('app.once.paused.action'), onPress: go.onSending },
      };
    case 'short':
      return {
        ...attention,
        title: t('app.once.short.title'),
        body: t('app.once.short.body', {
          cost: formatMoney(locale, update.card.cost.atMostCents, 'USD'),
          balance: balanceText(t, locale, update.card.cost.balanceCents),
        }),
        action: addMoney
          ? { label: t('app.once.short.action'), onPress: go.onAddMoney }
          : undefined,
      };
    default:
      return undefined;
  }
}

export function onceUpdateProps(input: {
  t: T;
  locale: string;
  update: Update;
  go: OnceGo;
  owner: boolean;
  start?: () => void;
}): Partial<OnceViewProps> {
  const { t, locale, update, go, owner, start } = input;
  const { card, waiting, started } = update;
  const sent = started?.status === 'sent';
  const open = started ?? waiting;
  const canEdit = started?.status === 'draft' || started?.status === 'undone';
  const block = whatWaits(update);
  const balance = balanceText(t, locale, card.cost.balanceCents);
  const time = new Intl.DateTimeFormat(locale, { hour: 'numeric' }).format(
    new Date(2026, 0, 1, 10),
  );
  return {
    who: t('app.once.who.beta'),
    cost: t('app.once.cost.update', { balance }),
    note: noteOf(t, update, go, owner, locale),
    card: {
      title: t('app.once.card.update'),
      topic: t('app.topics.name.updates'),
      subject: update.subject,
      draft: update.body,
      from: update.from,
      fromAddress: update.address ?? undefined,
      people: t('app.once.card.people', {
        n: card.reach,
        count: new Intl.NumberFormat(locale).format(card.reach),
      }),
      time: sent
        ? t('app.once.started.sent')
        : update.when === 'now'
          ? t('app.once.card.now')
          : t('app.once.card.tomorrow', { time }),
      cost: sent
        ? formatMoney(locale, card.cost.atMostCents, 'USD')
        : priceText(t, locale, card.cost.atMostCents),
      checks: sent ? undefined : t(block ? `app.once.card.held.${block}` : 'app.once.card.checks'),
      checksStatus: block ? 'held' : 'pass',
      balance: sent ? undefined : { label: t('app.card.balance'), amount: balance },
      primaryLabel: open
        ? t(sent ? 'app.once.results' : 'app.once.open')
        : start
          ? t('app.once.start')
          : undefined,
      onPrimary: open
        ? () => go.onUpdate(open.id, sent ? 'results' : started && canEdit ? undefined : 'card')
        : start,
    },
  };
}
