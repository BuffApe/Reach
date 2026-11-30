/**
 * The investor update (C-036), the update sent once that goes from her own address: where it
 * stands, its sheet (its words whole, who, from where, the cost and the checks), the day it went,
 * and her numbers this month. `once-props.ts` puts them on the page; scenes load this in Node.
 */

import { dayTime, listOf } from '../apps/app/src/screens/formats.ts';
import type { OnceNote, OnceViewProps } from '../apps/app/src/screens/OnceView.tsx';
import { costText } from './cost-words.ts';
import { maya, workspace } from './data/maya.ts';
import { INVESTOR_SEND_ID, investorNumbers, onceById } from './data/onetime.ts';
import { investorBlock, investorBody, investorsOf } from './onetime-store.ts';
import type { Common, Dispatch } from './screen-common.ts';
import type { Page } from './store.ts';

/** Revenue in whole dollars: a month's revenue never shows its cents (PLAY-21). */
const wholeMoney = (cents: number, c: Common) =>
  new Intl.NumberFormat(c.locale, {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(cents / 100);

/** The day the investor update went, in her time zone ("Nov 25"). */
export function sentDay(page: Page, c: Common): string {
  const at = page.sent.find((x) => x.id === INVESTOR_SEND_ID)?.at ?? page.now;
  return dayTime(c.locale, at, Date.parse(page.now), { timeZone: workspace.timeZone });
}

/** Where the investor update stands, and its button: read it and send, or what is missing. */
export function investorState(page: Page, c: Common, dispatch: Dispatch) {
  const block = investorBlock(page);
  const owner = page.sendAs.viewer === 'owner';
  const read = { onPrimary: () => dispatch({ type: 'once-review' }) };
  const names = listOf(
    investorsOf(page).map((p) => p.name),
    c.locale,
  );
  if (block === 'nobody') {
    // Nobody to send to: no card that says who and what it costs, only the one way forward.
    return {
      note: {
        icon: 'users',
        tone: 'attention',
        title: c.t('app.once.nobody.title'),
        body: c.t('app.once.nobody.body'),
      } as OnceNote,
      primary: { label: c.t('app.once.nobody.action'), onPress: c.go('people') },
    };
  }
  if (block === 'sent') {
    // Reading what went spends no accent: it is a quiet way back to the words.
    return {
      note: {
        icon: 'check',
        title: c.t('app.once.sent.title', { names }),
        body: c.t('app.once.sent.body'),
      } as OnceNote,
      card: { secondaryLabel: c.t('app.once.readSent'), onSecondary: read.onPrimary },
    };
  }
  if (!owner) {
    return {
      note: {
        icon: 'lock',
        title: c.t('app.once.only.title', { name: maya.firstName }),
        body: c.t('app.once.only.body', { name: maya.firstName }),
      } as OnceNote,
      card: { ...read, primaryLabel: c.t('app.once.readOnly') },
    };
  }
  const note: OnceNote | undefined =
    block === 'paused' || block === 'short'
      ? {
          icon: 'pause',
          tone: 'attention',
          title: c.t(`app.once.${block}.title`),
          body: c.t(`app.once.investor.${block}`),
        }
      : undefined;
  return { note, card: { ...read, primaryLabel: c.t('app.once.read') } };
}

/** The investor update's sheet: its words, who, from where, the cost and the checks. */
export function investorSheet(page: Page, c: Common, dispatch: Dispatch): OnceViewProps['sheet'] {
  const o = page.reaches.once;
  const d = onceById('investor');
  if (!o.reviewing || !d) return undefined;
  const people = investorsOf(page);
  const block = investorBlock(page);
  const mine = page.sendAs.viewer === 'owner' && !o.sent;
  return {
    subject: d.subject,
    value: investorBody(o),
    onChange: mine ? (text) => dispatch({ type: 'once-body', text }) : undefined,
    summary: [
      listOf(
        people.map((p) => p.name),
        c.locale,
      ),
      c.t('app.once.sheet.from', { line: `${d.line.split('@')[0] ?? d.line}@` }),
      costText(people.length, c),
      c.t('app.once.card.checks'),
    ].join(' · '),
    block: mine && block && block !== 'sent' ? c.t(`app.once.investor.${block}`) : undefined,
    button: mine
      ? c.t('app.once.send', { n: people.length, name: people[0]?.name ?? '' })
      : undefined,
    onSend: () => dispatch({ type: 'once-send' }),
    onClose: () => dispatch({ type: 'once-close' }),
  };
}

/** Her numbers this month, from Stripe, and how each moved since last month's update. */
export const investorNumbersOf = (c: Common): OnceViewProps['numbers'] => ({
  title: c.t('app.once.numbers.title'),
  from: c.t('app.once.numbers.from'),
  rows: investorNumbers.map((r) => ({
    id: r.id,
    label: c.t(`app.once.numbers.${r.id}`),
    value: r.money ? wholeMoney(r.now, c) : c.fmt(r.now),
    change: c.t('app.once.numbers.change', {
      change: r.money ? wholeMoney(r.change, c) : c.fmt(r.change),
    }),
  })),
});
