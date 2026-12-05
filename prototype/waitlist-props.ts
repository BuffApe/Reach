/**
 * The waitlist (C-035) on the playbook frame: the store's slice mapped onto the frame's props and
 * its own part (the page's link and code, the reward, the line, letting people in), its row in the
 * list, and Home's card with the milestone. Every count, cost and date goes through `Intl`.
 */
import { formatDate } from '@buffcore/i18n';
import type { PlaybookViewProps } from '../apps/app/src/screens/PlaybookView.tsx';
import type {
  WaitlistLetSheet,
  WaitlistPartsProps,
} from '../apps/app/src/screens/WaitlistParts.tsx';
import { costText } from './cost-words.ts';
import { maya, workspace } from './data/maya.ts';
import type { PlaybookRec } from './data/playbooks.ts';
import { WAITLIST_PAGE } from './data/playbooks-founders.ts';
import { costCents, line } from './data/update.ts';
import {
  embedCode,
  INVITE_DAYS,
  inviteEmail,
  lineFrom,
  MILESTONES,
  WAITING_CONFIRMS,
  WAITLIST_WEEK,
  waitlistWords,
} from './data/waitlist.ts';
import type { Common, Dispatch } from './screen-common.ts';
import type { Page } from './store.ts';
import { waitlistPageProps } from './waitlist-page-props.ts';
import { confirmedOf, letCount, waitingOf } from './waitlist-store.ts';
import { welcomeOf } from './waitlist-welcome-props.ts';

const DAY_MS = 24 * 3600_000;

/** The top of the line shows this many of the people still waiting. */
export const TOP_SHOWN = 5;

/** A date in her time zone, as her language writes it ("Dec 3"). */
export const dayOf = (c: Common, iso: string) =>
  formatDate(c.locale, iso, { month: 'short', day: 'numeric', timeZone: workspace.timeZone });

/** The milestone it passed, and the next one, in a line. */
function milestoneOf(page: Page, c: Common): string | undefined {
  const n = confirmedOf(page.reaches.waitlist);
  const passed = MILESTONES.filter((m) => m <= n).at(-1);
  if (!passed) return undefined;
  const next = MILESTONES.find((m) => m > n);
  const day = dayOf(c, WAITLIST_WEEK.milestoneAt);
  return next
    ? c.t('app.waitlist.line.milestone', { n: c.fmt(passed), day, next: c.fmt(next) })
    : c.t('app.waitlist.line.milestoneLast', { n: c.fmt(passed), day });
}

/**
 * The line a week on: who confirmed, who didn't, who went to the end and why, and the top: the
 * people still waiting, from the first not let in, by their place in the whole line.
 */
function lineOf(page: Page, c: Common): WaitlistPartsProps['line'] {
  const w = page.reaches.waitlist;
  if (!w.week) return undefined;
  const b = WAITLIST_WEEK.back;
  return {
    confirmed: c.t('app.waitlist.line.confirmed', { n: c.fmt(confirmedOf(w)) }),
    rows: [
      c.t('app.waitlist.line.unconfirmed', { n: c.fmt(WAITLIST_WEEK.unconfirmed) }),
      c.t('app.waitlist.line.back', {
        n: c.fmt(b.throwaway + b.device + b.burst),
        throwaway: c.fmt(b.throwaway),
        device: c.fmt(b.device),
        burst: c.fmt(b.burst),
      }),
    ],
    milestone: milestoneOf(page, c),
    top: lineFrom(w.letIn, Math.min(TOP_SHOWN, waitingOf(w))).map((r, i) => ({
      id: r.id,
      place: c.t('app.waitlist.line.place', { n: c.fmt(i + 1 + w.letIn) }),
      email: r.email,
      friends: c.t('app.waitlist.line.friends', { n: r.friends }),
    })),
  };
}

/** "Let the first 50 in": who, what they get, from where, the cost and the checks, before it goes. */
function letSheetOf(page: Page, c: Common, dispatch: Dispatch): WaitlistLetSheet {
  const w = page.reaches.waitlist;
  const n = letCount(w);
  const cost = n ? costCents(n) : 0;
  const short = n !== undefined && cost > page.balance;
  const until = new Date(Date.parse(page.now) + INVITE_DAYS * DAY_MS).toISOString();
  // The first she would let in: the top of those still waiting.
  const shown = n ? lineFrom(w.letIn, Math.min(3, n)).map((r) => r.email) : [];
  return {
    value: w.letText,
    onChange: (text) => dispatch({ type: 'waitlist-let-text', text }),
    error:
      w.letText.trim() !== '' && !n
        ? c.t('app.waitlist.let.error', { n: c.fmt(waitingOf(w)) })
        : undefined,
    who: shown,
    more: n && n > shown.length ? c.t('app.waitlist.let.more', { n: n - shown.length }) : undefined,
    summary: n
      ? c.t('app.waitlist.let.summary', { n, day: dayOf(c, until), cost: costText(n, c) })
      : undefined,
    invite: {
      subject: inviteEmail.subject,
      from: c.t('app.waitlist.let.inviteFrom', { line: line.address }),
      body: inviteEmail.body,
    },
    short: page.send.paused
      ? c.t('app.waitlist.let.paused')
      : short
        ? c.t('app.waitlist.let.short', { short: c.money(cost - page.balance) })
        : undefined,
    button: short ? c.t('app.waitlist.let.addMoney') : c.t('app.waitlist.let.send', { n: n ?? 0 }),
    disabled: c.offline || page.send.paused || !n,
    onSend: short ? c.go('balance-add') : () => dispatch({ type: 'waitlist-let-send' }),
    onClose: () => dispatch({ type: 'waitlist-let-close' }),
  };
}

/** What waits: every email while sending is paused, or confirmations while the balance is empty. */
function waitOf(
  page: Page,
  c: Common,
  dispatch: Dispatch,
  owner: boolean,
): WaitlistPartsProps['wait'] {
  if (page.reaches.waitlist.state !== 'on') return undefined;
  if (page.send.paused) {
    return {
      title: c.t('app.waitlist.paused.title'),
      body: c.t('app.waitlist.paused.body'),
      action: {
        label: c.t('app.waitlist.paused.action'),
        onPress: () => dispatch({ type: 'send-results' }),
      },
    };
  }
  if (page.balance > 0) return undefined;
  return {
    title: c.t('app.waitlist.empty.title'),
    body: c.t('app.waitlist.empty.body', { n: c.fmt(WAITING_CONFIRMS) }),
    action: owner
      ? { label: c.t('app.waitlist.empty.action'), onPress: c.go('balance-add') }
      : undefined,
  };
}

/** Her page as her people see it: its words, from the same props the page itself draws. */
function previewOf(page: Page, c: Common, dispatch: Dispatch): WaitlistPartsProps['preview'] {
  const v = waitlistPageProps(page, dispatch, c);
  return {
    page: {
      business: v.business,
      product: v.product,
      pitch: v.pitch,
      reward: v.reward,
      moves: v.moves,
      welcomes: v.welcomes,
    },
    open: page.reaches.waitlist.previewing,
    onOpen: () => dispatch({ type: 'waitlist-preview' }),
    onClose: () => dispatch({ type: 'waitlist-preview-close' }),
  };
}

/** The one primary: "Open your page" before it is on, then "Let people in" (the Owner's). */
function primaryOf(page: Page, c: Common, dispatch: Dispatch, owner: boolean) {
  const w = page.reaches.waitlist;
  if (w.state === 'ready') {
    return {
      label: c.t('app.waitlist.open'),
      onPress: () => dispatch({ type: 'waitlist-on' }),
      hint: c.t('app.waitlist.hint', { address: WAITLIST_PAGE }),
    };
  }
  if (owner && w.state === 'on' && w.week && waitingOf(w) > 0) {
    return {
      label: c.t('app.waitlist.letIn'),
      onPress: () => dispatch({ type: 'waitlist-let' }),
      hint: c.t('app.waitlist.letHint', { n: c.fmt(waitingOf(w)) }),
    };
  }
  return undefined;
}

/** The waitlist's own part of its page. */
function partsOf(page: Page, c: Common, dispatch: Dispatch, owner: boolean): WaitlistPartsProps {
  const w = page.reaches.waitlist;
  const n = confirmedOf(w);
  const until = new Date(Date.parse(w.letAt || page.now) + INVITE_DAYS * DAY_MS).toISOString();
  return {
    wait: waitOf(page, c, dispatch, owner),
    page:
      w.state === 'ready'
        ? undefined
        : {
            link: waitlistWords.address,
            embed: embedCode,
            copied: w.copied || undefined,
            onCopy: (what) => dispatch({ type: 'waitlist-copy', what }),
          },
    reward: {
      text: w.reward,
      promised:
        w.promised && w.promised !== w.reward
          ? c.t('app.waitlist.reward.promised', { n: c.fmt(n), reward: w.promised })
          : undefined,
      onEdit: owner ? () => dispatch({ type: 'waitlist-reward-edit' }) : undefined,
    },
    line: lineOf(page, c),
    preview: previewOf(page, c, dispatch),
    welcome: welcomeOf(page, c, dispatch),
    letIn:
      w.letIn > 0
        ? c.t('app.waitlist.letDone', { n: c.fmt(w.letIn), day: dayOf(c, until) })
        : undefined,
    only: owner ? undefined : c.t('app.waitlist.only', { name: maya.firstName }),
    rewardSheet: w.editing
      ? {
          value: w.draft,
          onChange: (text) => dispatch({ type: 'waitlist-reward-text', text }),
          warn: w.warned
            ? c.t('app.waitlist.reward.warn', { n: c.fmt(n), reward: w.promised })
            : undefined,
          onSave: () => dispatch({ type: 'waitlist-reward-save' }),
          onClose: () => dispatch({ type: 'waitlist-reward-close' }),
        }
      : undefined,
    letSheet: w.letting ? letSheetOf(page, c, dispatch) : undefined,
  };
}

/** The waitlist on the frame: where it stands, its switch, "Let people in", and its own part. */
export function waitlistOf(
  page: Page,
  p: PlaybookRec,
  c: Common,
  dispatch: Dispatch,
): Partial<PlaybookViewProps> {
  if (p.id !== 'waitlist') return {};
  const w = page.reaches.waitlist;
  const owner = page.sendAs.viewer === 'owner';
  const on = w.state === 'on';
  return {
    status: w.state,
    next: w.justOn ? c.t('app.waitlist.next') : undefined,
    offNote: w.state === 'off' ? c.t('app.waitlist.offNote') : undefined,
    cost: c.t('app.waitlist.cost', { balance: c.money(page.balance) }),
    gate: c.t('app.waitlist.gate'),
    onToggle: () => dispatch({ type: on ? 'waitlist-off' : 'waitlist-on' }),
    primaryAction: primaryOf(page, c, dispatch, owner),
    lockedNote: c.t('app.waitlist.locked'),
    waitlist: partsOf(page, c, dispatch, owner),
  };
}

/** Its row in the list, once it is on: how many confirmed. */
export function waitlistRow(page: Page, p: PlaybookRec, c: Common) {
  const w = page.reaches.waitlist;
  if (p.id !== 'waitlist' || w.state !== 'on') return {};
  return { end: c.t('app.waitlist.row', { n: c.fmt(confirmedOf(w)) }) };
}

/** Home's card while it is on: how many confirmed, and the milestone (a push when alerts land). */
export function homeWaitlist(page: Page, c: Common, dispatch: Dispatch) {
  const w = page.reaches.waitlist;
  if (w.state !== 'on') return {};
  const n = confirmedOf(w);
  return {
    playbook: {
      icon: 'list-ordered' as const,
      name: c.t('app.waitlist.home.name'),
      numbers: c.t('app.waitlist.row', { n: c.fmt(n) }),
      note: milestoneOf(page, c) ?? c.t('app.waitlist.home.fresh'),
    },
    onPlaybook: () => dispatch({ type: 'playbook-open', id: 'waitlist' }),
  };
}
