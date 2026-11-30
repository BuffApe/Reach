/** The update card's props from what `flows` answered (C-014): who it reaches, when, the checks, the cost and the email. */
import type { RouteOutput } from '@buffcore/contracts';
import { formatMoney, type T } from '@buffcore/i18n';
import type { listLines } from 'channels-extension/contract';
import type { getTopics } from 'contacts-extension/contract';
import type { getLook } from 'flows-extension/look-contract';
import type { getUpdate } from 'flows-extension/update-contract';
import { layoutFor, oneLine, signatureFor } from './look-frame.ts';
import { topicLabel } from './topic-words.ts';
import type { UpdateCardViewProps } from './UpdateCardView.tsx';
import {
  balanceOf,
  type CardData,
  type CardFixes,
  checksOf,
  factsOf,
  isShort,
} from './update-card-words.ts';
import { topicWords, whenText } from './update-words.ts';

/** Everything the card reads, as it was answered. */
export interface CardInputs {
  view: RouteOutput<typeof getUpdate>;
  card: CardData;
  lines: RouteOutput<typeof listLines> | undefined;
  topics: RouteOutput<typeof getTopics> | undefined;
  look: RouteOutput<typeof getLook> | undefined;
  /** The balance as `reach` last said it, which moves on its own after a top-up. */
  balance: number | undefined;
}

/** The card's words about who it reaches and who it holds back; the topic goes under the count. */
function peopleWords(t: T, locale: string, card: CardData) {
  const n = new Intl.NumberFormat(locale);
  const unagreed = Math.max(0, card.total - card.agreed);
  return {
    people:
      card.reach === 0
        ? t('app.card.people.none')
        : t('app.card.people', { agreed: n.format(card.reach), total: n.format(card.total) }),
    skipped:
      unagreed > 0 ? t('app.card.skipped.unagreed', { skipped: n.format(unagreed) }) : undefined,
    fatigued:
      card.fatigued > 0
        ? t('app.card.fatigued', { n: n.format(card.fatigued), limit: n.format(card.limit) })
        : undefined,
  };
}

/** The email as it will arrive: who it is from, her layout, her signature and her postal address. */
function emailOf(i: CardInputs): NonNullable<UpdateCardViewProps['email']> {
  const chosen = (i.lines?.items ?? []).find((one) => one.id === i.view.update.lineId);
  const layout = layoutFor(i.look, chosen?.address);
  return {
    from: layout?.name && chosen ? `${layout.name} <${chosen.address}>` : (chosen?.address ?? ''),
    layout: layout?.name ?? '',
    style: layout?.style ?? 'plain',
    logo: layout?.logo ?? false,
    signature: oneLine(signatureFor(i.look, chosen?.address, chosen?.ownerId)),
    address: oneLine(i.card.address ?? ''),
  };
}

/**
 * What the card shows once its data is in. The balance is the live one, so a top-up shows at once; without
 * `reach` the cost is said to be unmetered and nothing is short.
 */
export function cardFace(
  t: T,
  locale: string,
  i: CardInputs,
  fix: CardFixes,
): Partial<UpdateCardViewProps> {
  const { view, card } = i;
  const balance = balanceOf(card, i.balance);
  const topics = i.topics?.topics ?? [];
  const topic = topicWords(t, locale, view.update.topic, topics);
  const named = topics.find((one) => one.key === view.update.topic);
  const words = peopleWords(t, locale, card);
  // Once approved its money is held, so the balance is not measured against the cost again (a hold lowers it).
  const status = view.update.status;
  const open = status === 'draft' || status === 'undone' || status === 'held';
  const notEnough = open && isShort(card, balance);
  return {
    ...words,
    // Its name as she gave it ("Product updates"), on its own line under the count (SEND-10).
    ...(card.reach > 0 ? { topic: named ? topicLabel(t, named) : view.update.topic } : {}),
    faces: card.reach === 0 ? [] : view.audience.names.map((name) => ({ name })),
    time:
      status === 'held'
        ? t(notEnough ? 'app.card.when.heldShort' : 'app.card.when.held')
        : whenText(t, locale, view.update.when),
    cost: card.cost.metered
      ? formatMoney(locale, card.cost.atMostCents, 'USD')
      : t('app.card.cost.unmetered'),
    facts: factsOf(locale, card, balance, view.span),
    email: emailOf(i),
    checks: checksOf(t, locale, card, topic, fix),
    tooMany: card.tooMany,
    notEnough,
    unmetered: !card.cost.metered,
  };
}
