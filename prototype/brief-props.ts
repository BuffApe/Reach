/**
 * The morning brief as Home says it (C-031): the brief's model (`brief-model.ts`) put into words
 * through `t()` and `Intl`, with its actions. Its rows are the inbox's own (`inbox-rows.ts`), and
 * what the AI did is the record's own counting, so Home, the inbox and the record say one thing.
 */
import { briefAiWords, briefCounts } from '../apps/app/src/screens/brief-words.ts';
import type { BriefRow, HomeBriefProps } from '../apps/app/src/screens/HomeBrief.tsx';
import { timeOf } from './ai-record-props.ts';
import { type Brief, briefOf } from './brief-model.ts';
import { type Conversation, mates } from './data/inbox.ts';
import { addressDone } from './domain-store.ts';
import { dayName } from './inbox-format.ts';
import { lastMessage } from './inbox-model.ts';
import { rowOf } from './inbox-rows.ts';
import type { Common, Dispatch } from './screen-common.ts';
import { emailOut, type Page } from './store.ts';

/** The teammate at the Need you card's foot, when they answered or hold anything. */
function mateOf(brief: Brief, c: Common): HomeBriefProps['mate'] {
  const m = brief.mate;
  if (!m || m.answered + m.holds === 0) return undefined;
  const who = mates[m.id];
  return {
    name: who.name,
    hue: who.hue,
    line: c.t('app.home.brief.team', { name: who.first, answered: m.answered, holds: m.holds }),
    online: m.online,
  };
}

/**
 * What the AI did since yesterday: the Handled number, then the record's counts; and in one line
 * the whole cents it drew, with the 20% in them. The fractions and the rule about cents stay on
 * the record (HOME-19). Nothing since yesterday is one line, with no money (LIVE-04).
 */
function aiOf(brief: Brief, c: Common): HomeBriefProps['ai'] {
  const off = brief.off
    ? c.t('app.home.brief.ai.off', {
        name: mates[brief.off.by].first,
        time: timeOf(brief.off.at, c),
      })
    : undefined;
  return briefAiWords({ ...brief.ai, handled: brief.handled }, c.t, c.money, off);
}

/** Home's brief from the page, with its actions. */
export function briefPropsOf(page: Page, c: Common, dispatch: Dispatch): HomeBriefProps {
  const b = page.inbox;
  const brief = briefOf(b, page.ai);
  const row = (x: Conversation): BriefRow => rowOf(x, b, c);
  return {
    first: brief.first,
    load: c.load,
    asOf: c.offline ? timeOf(b.now, c) : undefined,
    // The Need you card lists the mail at risk first, then the rest, so its figure counts both;
    // At risk is the part of it waiting for days.
    counts: briefCounts(c.fmt, brief.need.length, brief.risk.length, brief.handled),
    // Since the day they wrote: the last email, which is theirs.
    risk: brief.risk.map((x) => ({
      ...row(x),
      waiting: dayName(c, lastMessage(x)?.at ?? b.now, b.now),
    })),
    need: brief.need.map(row),
    me: brief.me ? mates[brief.me].name : '',
    mate: mateOf(brief, c),
    ai: aiOf(brief, c),
    owner: page.sendAs.viewer === 'owner',
    onOpen: (id) => dispatch({ type: 'inbox-open', id }),
    onNeedAll: () => dispatch({ type: 'inbox-view', view: 'for-me' }),
    onAi: c.go('ai-record'),
    // The owner turns it back on there and then, said with Undo (HOME-11).
    onSwitch: () => dispatch({ type: 'ai-back-on' }),
    backOn: page.ai.toast?.kind === 'on',
    onOff: () => dispatch({ type: 'ai-switch', on: false }),
    onToastGone: () => dispatch({ type: 'ai-toast-gone' }),
    onRetry: c.onRetry,
  };
}

/**
 * Everything is set up: the site read, the first email out, people in and her address done (or
 * skipped; on a server that sends from its own address, its page seen, C-144).
 */
const setUp = (page: Page) =>
  page.profile !== null &&
  emailOut(page.firstEmail) &&
  page.people.total > 0 &&
  (addressDone(page.domain) || page.domain.status === 'skipped');

/**
 * Home shows the brief once mail has come in, or once she is set up and waiting for it; before that
 * Home is the first steps alone.
 */
export function homeBrief(page: Page, c: Common, dispatch: Dispatch): { brief?: HomeBriefProps } {
  return page.inbox.convs.length > 0 || setUp(page)
    ? { brief: briefPropsOf(page, c, dispatch) }
    : {};
}
