/** What the update card says (C-014): the checks with what each looked at, and the numbers and times. */
import { formatDate } from '@buffcore/i18n';
import type { CardFacts } from '../apps/app/src/screens/UpdateCardView.tsx';
import { agreedOf } from '../apps/app/src/screens/update-words.ts';
import type { GateCheck } from '../design/components/GateRow.tsx';
import { minimumCents } from './data/balance.ts';
import { updateSend } from './data/sends.ts';
import { DRAFT_CENTS, FIRST_HOUR, LAST_HOUR, QUIET, SEND_ON, tooManyShare } from './data/update.ts';
import type { Common, Dispatch } from './screen-common.ts';
import type { Gate } from './send-gate.ts';
import type { Page } from './store.ts';

/** An hour of tomorrow, as her language writes a time. */
export const hourText = (c: Common, hour: number) =>
  new Intl.DateTimeFormat(c.locale, { timeStyle: 'short' }).format(new Date(2026, 10, 19, hour));

/**
 * What the update took from her balance when it went: its line in her history (`ledger.ts`). The
 * card, Results and the balance all say this one amount once it has gone; before, the card says the
 * most it can take (`gate.cost`), and this is undefined.
 */
export const takenOf = (page: Page): number | undefined =>
  page.funds.extra.filter((e) => e.id === `e-sends-${updateSend.id}`).pop()?.cents;

/** What the AI draft costs, formatted: the one number the entry and the card both say. */
export const draftCost = (c: Common) => c.money(DRAFT_CENTS);

/** Every check the gate runs, each with what it checked and what it found. */
export function checks(gate: Gate, c: Common, dispatch: Dispatch, topic: string): GateCheck[] {
  const { t } = c;
  const quiet = { from: hourText(c, QUIET.from), to: hourText(c, QUIET.to) };
  return [
    gate.tooMany
      ? {
          id: 'consent',
          label: t('app.gate.consent'),
          status: 'blocked',
          detail: t('app.gate.consent.blocked', {
            agreed: c.fmt(gate.agreed),
            total: c.fmt(gate.total),
            topic,
          }),
          fixLabel: t('app.gate.consent.fix'),
          onFix: () => dispatch({ type: 'send-list', kind: 'unagreed' }),
        }
      : {
          id: 'consent',
          label: t('app.gate.consent'),
          status: 'pass',
          detail: t('app.gate.consent.pass', {
            agreed: c.fmt(gate.agreed),
            total: c.fmt(gate.total),
            share: c.fmt(tooManyShare * 100),
            topic,
          }),
        },
    {
      id: 'quiet',
      label: t('app.gate.quiet'),
      status: 'pass',
      detail: t('app.gate.quiet.pass', quiet),
    },
    gate.fatigued > 0
      ? {
          id: 'fatigue',
          label: t('app.gate.fatigue'),
          status: 'warning',
          detail: t('app.gate.fatigue.warning', { n: gate.fatigued, limit: c.fmt(gate.limit) }),
          fixLabel: t('app.gate.fatigue.fix'),
          onFix: () => dispatch({ type: 'topics-limits' }),
        }
      : {
          id: 'fatigue',
          label: t('app.gate.fatigue'),
          status: 'pass',
          detail: t('app.gate.fatigue.pass', { limit: c.fmt(gate.limit) }),
        },
    gate.spam.length > 0
      ? {
          id: 'spam',
          label: t('app.gate.spam'),
          // The build blocks spam signals (C-014): Send waits until the words are changed.
          status: 'blocked',
          detail: [...gate.spam.map((x) => t(`app.gate.spam.${x}`)), t('app.gate.spam.why')].join(
            ' ',
          ),
          fixLabel: t('app.gate.spam.fix'),
          onFix: () => dispatch({ type: 'go', screen: 'update' }),
        }
      : { id: 'spam', label: t('app.gate.spam'), status: 'pass', detail: t('app.gate.spam.pass') },
    {
      id: 'unsubscribe',
      label: t('app.gate.unsubscribe'),
      status: 'pass',
      detail: t('app.gate.unsubscribe.pass'),
    },
    gate.postal
      ? {
          id: 'postal',
          label: t('app.gate.postal'),
          status: 'blocked',
          detail: t('app.gate.postal.blocked'),
          fixLabel: t('app.gate.postal.fix'),
          onFix: () => dispatch({ type: 'send-fix-postal' }),
        }
      : {
          id: 'postal',
          label: t('app.gate.postal'),
          status: 'pass',
          detail: t('app.gate.postal.pass'),
        },
  ];
}

/**
 * The numbers and times the card's sentences use. `taken` is what it took once it went: then the
 * cost is that, not the most it could take.
 */
export function factsOf(c: Common, gate: Gate, taken?: number): CardFacts {
  const first = hourText(c, FIRST_HOUR);
  const last = hourText(c, LAST_HOUR);
  const date = formatDate(c.locale, SEND_ON, { dateStyle: 'medium' });
  return {
    agreed: c.fmt(gate.reach),
    total: c.fmt(gate.total),
    skipped: c.fmt(gate.skipped),
    balance: c.money(gate.balance),
    cost: c.money(taken ?? gate.cost),
    left: c.money(gate.left),
    shortBy: c.money(gate.shortBy),
    minimum: c.money(minimumCents),
    share: new Intl.NumberFormat(c.locale, { style: 'percent' }).format(tooManyShare),
    need: c.fmt(agreedOf(tooManyShare).need),
    per: c.fmt(agreedOf(tooManyShare).per),
    first,
    last,
    draftCost: draftCost(c),
    sentAt: c.t('app.card.sentAt', { date, first, last }),
  };
}
