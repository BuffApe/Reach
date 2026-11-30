/**
 * The updates sent once (C-036), as their screen and their scenes both draw them: the launch and the
 * beta ask show the update as it would go (her beta users who agreed to product updates, tomorrow
 * at ten their time, its cost and checks, from the same gate the card reads), then open it filled
 * in. The investor update goes one email each, from her own address, to the people she marked
 * Investor. Scenes load in Node, where the views can't, so this keeps to plain modules.
 */

import { listOf } from '../apps/app/src/screens/formats.ts';
import type { OnceNote, OnceViewProps } from '../apps/app/src/screens/OnceView.tsx';
import type { PlaybookListProps } from '../apps/app/src/screens/PlaybookList.tsx';
import { betaJoins, betaWhenOf } from './beta-joins.ts';
import { costText } from './cost-words.ts';
import { fine } from './data/facts.ts';
import { maya, workspace } from './data/maya.ts';
import { type OnceId, onceById } from './data/onetime.ts';
import { playbookById } from './data/playbooks-own.ts';
import { topicById } from './data/topics.ts';
import { exactCents, SEND_HOUR } from './data/update.ts';
import { investorNumbersOf, investorSheet, investorState, sentDay } from './once-investor.ts';
import { investorBody, investorsOf, updateWaiting } from './onetime-store.ts';
import type { Common, Dispatch } from './screen-common.ts';
import { gateNow } from './send-gate.ts';
import type { Page } from './store.ts';
import { inputs } from './topics-store.ts';

export const isOnce = (id: string): id is OnceId =>
  id === 'launch' || id === 'investor' || id === 'beta-feedback';

/** The open playbook's page is an update sent once: not Beta feedback asking each one who joins. */
export const onceNow = (page: Page): boolean =>
  isOnce(page.reaches.playbooks.open) && !betaJoins(page);

/** The update's topic, as the card's head says it ("Product updates"). */
function topicOf(page: Page, c: Common): string {
  const x = topicById(inputs(page.topics, page.people.consent.email.agreed), page.send.topic);
  return x ? (x.name ?? c.t(`app.topics.name.${x.id}`)) : '';
}

/** "tomorrow 10 AM their time": one part of the card's line, mid-line, so lower case. */
const tomorrow = (c: Common) =>
  c.t('app.once.card.tomorrow', {
    time: new Intl.DateTimeFormat(c.locale, { hour: 'numeric' }).format(
      new Date(2026, 10, 19, SEND_HOUR),
    ),
  });

/** What a launch or a beta ask waits for, said plainly: the address, the pause, or money. */
function heldOf(page: Page): 'postal' | 'paused' | 'short' {
  const gate = gateNow(page);
  if (gate.postal) return 'postal';
  return page.send.paused ? 'paused' : 'short';
}

type Card = Pick<NonNullable<OnceViewProps['card']>, 'primaryLabel' | 'onPrimary'>;

/** Where a launch or a beta ask stands, and its button: start it, or open the update it started. */
function updateState(page: Page, id: OnceId, c: Common, dispatch: Dispatch) {
  const s = page.send;
  const open = {
    primaryLabel: c.t('app.once.open'),
    onPrimary: () => dispatch({ type: 'send-open' }),
  };
  if (page.reaches.once.started === id && s.drafted) {
    const note: OnceNote = { icon: 'pen-line', title: c.t(`app.once.started.${s.delivery}`) };
    if (s.delivery === 'draft') return { note, card: { ...open, onPrimary: c.go('update') } };
    if (s.delivery === 'sent') {
      const results = { onPrimary: () => dispatch({ type: 'send-results' }) };
      return {
        note: { ...note, icon: 'check' as const },
        card: { ...results, primaryLabel: c.t('app.once.results') },
      };
    }
    return { note: { ...note, icon: 'clock' as const, body: c.t('app.once.undo') }, card: open };
  }
  if (updateWaiting(page)) {
    const note: OnceNote = {
      icon: 'clock',
      title: c.t('app.once.waiting.title'),
      body: c.t('app.once.waiting.body', { subject: s.subject }),
    };
    return { note, card: open };
  }
  const start: Card = {
    primaryLabel: c.t('app.once.start'),
    onPrimary: () =>
      dispatch({ type: 'once-start', id: id === 'launch' ? 'launch' : 'beta-feedback' }),
  };
  return { note: blockOf(page, c, dispatch), card: start };
}

/** What holds an update she hasn't started: her postal address missing, a pause, the balance. */
function blockOf(page: Page, c: Common, dispatch: Dispatch): OnceNote | undefined {
  const gate = gateNow(page);
  const attention = { icon: 'pause' as const, tone: 'attention' as const };
  if (gate.postal) {
    return {
      ...attention,
      icon: 'triangle-alert',
      title: c.t('app.gate.postal'),
      body: c.t('app.gate.postal.blocked'),
      action: { label: c.t('app.gate.postal.fix'), onPress: c.go('postal') },
    };
  }
  if (page.send.paused) {
    return {
      ...attention,
      title: c.t('app.once.paused.title'),
      body: c.t('app.once.paused.body'),
      action: {
        label: c.t('app.once.paused.action'),
        onPress: () => dispatch({ type: 'send-results' }),
      },
    };
  }
  if (!gate.short) return undefined;
  const owner = page.sendAs.viewer === 'owner';
  return {
    ...attention,
    title: c.t('app.once.short.title'),
    body: c.t('app.once.short.body', { cost: c.money(gate.cost), balance: c.money(page.balance) }),
    action: owner
      ? { label: c.t('app.once.short.action'), onPress: c.go('balance-add') }
      : undefined,
  };
}

/** The view's props for the open update, as the screen and the scenes both draw it. */
export function onceProps(
  page: Page,
  dispatch: Dispatch,
  c: Common,
  list?: PlaybookListProps,
): OnceViewProps | undefined {
  const id = page.reaches.playbooks.open;
  if (!isOnce(id)) return undefined;
  const p = playbookById(id);
  const d = onceById(id);
  if (!p || !d) return undefined;
  const investor = id === 'investor';
  const gate = gateNow(page);
  const people = investorsOf(page);
  const state = investor ? investorState(page, c, dispatch) : updateState(page, id, c, dispatch);
  const n = investor ? people.length : gate.reach;
  const sent = investor && page.reaches.once.sent;
  const card: OnceViewProps['card'] = {
    title: c.t(investor ? 'app.once.card.investor' : 'app.once.card.update'),
    topic: investor ? undefined : topicOf(page, c),
    from: investor ? maya.name : workspace.name,
    fromAddress: d.line,
    subject: d.subject,
    // The card's preview runs its paragraphs together itself (PLAY-04, ApprovalCard's Words).
    draft: investor ? investorBody(page.reaches.once) : d.body,
    people: sent
      ? listOf(
          people.map((x) => x.name),
          c.locale,
        )
      : c.t(investor ? 'app.once.card.investors' : 'app.once.card.people', {
          n,
          count: c.fmt(n),
        }),
    // After it went, the line says when and what it took, never the future (PLAY-14).
    time: sent
      ? c.t('app.once.card.sent', { day: sentDay(page, c) })
      : investor
        ? c.t('app.once.card.now')
        : tomorrow(c),
    cost: sent ? fine(exactCents(n), c.locale) : costText(n, c),
    checks: sent
      ? undefined
      : c.t(gate.ok || investor ? 'app.once.card.checks' : `app.once.card.held.${heldOf(page)}`),
    checksStatus: gate.ok || investor ? 'pass' : 'held',
    balance: sent ? undefined : { label: c.t('app.card.balance'), amount: c.money(page.balance) },
    ...('card' in state ? state.card : {}),
  };
  return {
    name: p.name,
    line: p.line,
    // Beta feedback asks everyone now here, or each one who joins on its playbook page (PLAY-06).
    when: betaWhenOf(page, c, dispatch),
    note: state.note,
    card: 'primary' in state ? undefined : card,
    primary: 'primary' in state ? state.primary : undefined,
    people:
      investor && people.length > 0
        ? {
            title: c.t('app.once.people.title'),
            rows: people.map((x) => ({ id: x.id, name: x.name, email: x.email })),
          }
        : undefined,
    numbers: investor ? investorNumbersOf(c) : undefined,
    who: d.who ?? p.reach.who,
    words: p.words,
    cost: c.t(investor ? 'app.once.cost.investor' : 'app.once.cost.update', {
      balance: c.money(page.balance),
    }),
    gate: c.t(investor ? 'app.once.gate.investor' : 'app.playbook.gateBody'),
    sheet: investorSheet(page, c, dispatch),
    list,
    load: c.load,
    offline: c.offline,
    onBack: () => dispatch({ type: 'playbook-list' }),
    onRetry: c.onRetry,
  };
}
