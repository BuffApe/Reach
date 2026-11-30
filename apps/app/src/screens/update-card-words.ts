/** What the update's card says in words (C-014): its checks with what each found and its fix, and the numbers its sentences use. */
import type { RouteOutput } from '@buffcore/contracts';
import { formatMoney, type T } from '@buffcore/i18n';
import type { getUpdateCard } from 'flows-extension/update-contract';
import { MIN_TOPUP_CENTS } from 'reach-extension/contract';
import type { GateCheck } from '../../../../design/components/GateRow.tsx';
import type { CardFacts } from './UpdateCardView.tsx';
import { agreedOf, hourText, momentText, QUIET } from './update-words.ts';

export type CardData = RouteOutput<typeof getUpdateCard>;
type Found = CardData['checks'][number];

/** Where each fix leads: the people who did not agree, the draft, the postal address, and asking again. */
export interface CardFixes {
  onPeople: () => void;
  onEdit: () => void;
  onPostal: () => void;
  onRecheck: () => void;
}

/** The balance the card measures the cost against: the live one when it is known, else what the card was told. */
export const balanceOf = (card: CardData, live: number | undefined): number | null =>
  live ?? card.cost.balanceCents;

/** The balance does not cover the most it can take. Without `reach` nothing is counted, so nothing is short. */
export const isShort = (card: CardData, balance: number | null): boolean =>
  card.cost.metered && balance !== null && card.cost.atMostCents > balance;

/** What the gate found for one check; a check it did not report passes. */
const foundFor = (card: CardData, name: Found['check']): Found =>
  card.checks.find((one) => one.check === name) ?? {
    check: name,
    status: 'pass',
    text: null,
    found: [],
  };

/** Consent and topic: blocked when too many never agreed, with the way to see who. */
function consent(t: T, n: Intl.NumberFormat, card: CardData, topic: string, fix: CardFixes) {
  const words = { agreed: n.format(card.agreed), total: n.format(card.total), topic };
  const base = { id: 'consent', label: t('app.gate.consent') };
  return card.tooMany
    ? {
        ...base,
        status: 'blocked' as const,
        detail: t('app.gate.consent.blocked', words),
        fixLabel: t('app.gate.consent.fix'),
        onFix: fix.onPeople,
      }
    : {
        ...base,
        status: 'pass' as const,
        detail: t('app.gate.consent.pass', { ...words, share: n.format(card.share * 100) }),
      };
}

/** Quiet hours are a rule the send keeps for each person, so they are always a pass here, said in words. */
const quiet = (t: T, locale: string): GateCheck => ({
  id: 'quiet',
  label: t('app.gate.quiet'),
  status: 'pass',
  detail: t('app.gate.quiet.pass', {
    from: hourText(locale, QUIET.from),
    to: hourText(locale, QUIET.to),
  }),
});

/** Fatigue: those at their weekly limit are skipped this time and get the next one. */
function fatigue(t: T, n: Intl.NumberFormat, card: CardData): GateCheck {
  const base = { id: 'fatigue', label: t('app.gate.fatigue') };
  const limit = n.format(card.limit);
  return card.fatigued > 0
    ? {
        ...base,
        status: 'warning',
        detail: t('app.gate.fatigue.warning', { n: card.fatigued, limit }),
      }
    : { ...base, status: 'pass', detail: t('app.gate.fatigue.pass', { limit }) };
}

/** Spam signals: what was found, each in a sentence, and back to the draft to fix it. */
function spam(t: T, card: CardData, fix: CardFixes): GateCheck {
  const found = foundFor(card, 'spam');
  const base = { id: 'spam', label: t('app.gate.spam') };
  return found.status === 'pass'
    ? { ...base, status: 'pass', detail: t('app.gate.spam.pass') }
    : {
        ...base,
        status: found.status,
        // Each thing found, then why it matters, said once (SEND-11).
        detail: [
          ...found.found.map((one) => t(`app.gate.spam.${one}`)),
          t('app.gate.spam.why'),
        ].join(' '),
        fixLabel: t('app.gate.spam.fix'),
        onFix: fix.onEdit,
      };
}

/** The unsubscribe link: Reach makes it for each person; when it cannot, nothing goes, and she can ask again. */
function unsubscribe(t: T, card: CardData, fix: CardFixes): GateCheck {
  const found = foundFor(card, 'content');
  const base = { id: 'unsubscribe', label: t('app.gate.unsubscribe') };
  return found.status === 'pass'
    ? { ...base, status: 'pass', detail: t('app.gate.unsubscribe.pass') }
    : {
        ...base,
        status: found.status,
        detail: t('app.gate.unsubscribe.blocked'),
        fixLabel: t('app.gate.unsubscribe.fix'),
        onFix: fix.onRecheck,
      };
}

/** The postal address the law asks for: missing, and where to add it. */
function postal(t: T, card: CardData, fix: CardFixes): GateCheck {
  const found = foundFor(card, 'postal');
  const base = { id: 'postal', label: t('app.gate.postal') };
  return found.status === 'pass'
    ? { ...base, status: 'pass', detail: t('app.gate.postal.pass') }
    : {
        ...base,
        status: found.status,
        detail: t('app.gate.postal.blocked'),
        fixLabel: t('app.gate.postal.fix'),
        onFix: fix.onPostal,
      };
}

/** The checks as the card's gate row shows them, each with what it found and, when it can be fixed, how. */
export function checksOf(
  t: T,
  locale: string,
  card: CardData,
  topic: string,
  fix: CardFixes,
): GateCheck[] {
  const n = new Intl.NumberFormat(locale);
  return [
    consent(t, n, card, topic, fix),
    quiet(t, locale),
    fatigue(t, n, card),
    spam(t, card, fix),
    unsubscribe(t, card, fix),
    postal(t, card, fix),
  ];
}

/** The numbers and times the card's sentences use, all through `Intl`. */
export function factsOf(
  locale: string,
  card: CardData,
  balance: number | null,
  span: { first: string; last: string } | null,
): CardFacts {
  const money = (cents: number) => formatMoney(locale, cents, 'USD');
  const n = new Intl.NumberFormat(locale);
  const cost = card.cost.atMostCents;
  const have = balance ?? 0;
  return {
    agreed: n.format(card.reach),
    total: n.format(card.total),
    skipped: n.format(Math.max(0, card.total - card.agreed)),
    balance: money(have),
    cost: money(cost),
    left: money(Math.max(0, have - cost)),
    shortBy: money(Math.max(0, cost - have)),
    minimum: money(MIN_TOPUP_CENTS),
    share: new Intl.NumberFormat(locale, { style: 'percent' }).format(card.share),
    need: n.format(agreedOf(card.share).need),
    per: n.format(agreedOf(card.share).per),
    first: span ? momentText(locale, span.first) : '',
    last: span ? momentText(locale, span.last) : '',
    // Drafting is not metered yet (C-013 charges nothing for it), so the card says it cost nothing.
    draftCost: money(0),
    sentAt: '',
  };
}
