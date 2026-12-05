/**
 * The welcome series as its screen says it (C-034): before it is on, what one person costs over
 * the three emails and the flow it takes over from; a week on, each email's numbers, who never
 * opened, and who is next by name with when it goes in their time and what it costs, one waiting
 * for quiet hours to end; with too little money, that those wait whole. Without her product's
 * sign-ups it can't turn on, and says the one place that fixes it.
 */
import { formatDate, formatList } from '@buffcore/i18n';
import type { PlaybookRow } from '../apps/app/src/screens/PlaybookList.tsx';
import type { PlaybookSeriesProps } from '../apps/app/src/screens/PlaybookSeries.tsx';
import type { PlaybookViewProps } from '../apps/app/src/screens/PlaybookView.tsx';
import { costText, spentText } from './cost-words.ts';
import { fine } from './data/facts.ts';
import { maya } from './data/maya.ts';
import type { PlaybookRec } from './data/playbooks.ts';
import { costCents, exactCents } from './data/update.ts';
import {
  OLD_WELCOME,
  WELCOME_EMAILS,
  WELCOME_SENT,
  WELCOME_WEEK,
  type WelcomeEmail,
} from './data/welcome.ts';
import { readWaits } from './flows-timing-steps.ts';
import { stepsOf } from './playbooks-store.ts';
import type { Common, Dispatch } from './screen-common.ts';
import { overlapOf } from './sign-up-week.ts';
import type { Page } from './store.ts';
import { welcomeBlocked } from './welcome-store.ts';

/** The series' row in the list: what it needs when her product sends no sign-ups. */
export function welcomeRow(page: Page, p: PlaybookRec, c: Common): Partial<PlaybookRow> {
  if (p.id !== 'welcome' || !welcomeBlocked(page)) return {};
  return { need: c.t('app.welcome.row.need') };
}

/** Who is next, by when, in their time; one that came due in quiet hours waits for 8 AM. */
function nextOf(page: Page, c: Common): NonNullable<PlaybookSeriesProps['next']> {
  const rows = WELCOME_WEEK.next.map((x) => {
    const time = formatDate(c.locale, x.at, {
      weekday: 'short',
      hour: 'numeric',
      minute: '2-digit',
      timeZone: x.zone,
    });
    const n = WELCOME_EMAILS.indexOf(x.email) + 1;
    return {
      id: x.id,
      name: x.name,
      what: c.t(x.ifOpened ? 'app.welcome.ifOpened' : 'app.welcome.what', { n, time }),
      wait: x.quiet ? c.t('app.welcome.quiet') : undefined,
    };
  });
  return {
    title: c.t('app.welcome.next'),
    cost: c.t('app.welcome.nextCost', {
      count: rows.length,
      cost: costText(rows.length, c),
      balance: c.money(page.balance),
    }),
    rows,
  };
}

/** "9 sent · 7 opened": an email's own numbers a week on. */
const numbersOf = (id: WelcomeEmail, c: Common) =>
  c.t('app.welcome.numbers', {
    sent: c.fmt(WELCOME_WEEK.emails[id].sent),
    opened: c.fmt(WELCOME_WEEK.emails[id].opened),
  });

const isEmail = (id: string): id is WelcomeEmail =>
  (WELCOME_EMAILS as readonly string[]).includes(id);

/**
 * A week on, the recipe is the one list of its emails: each send step says how it did, so no card
 * repeats them (PLAY-09).
 */
const stepsWithNumbers = (page: Page, c: Common) =>
  readWaits('welcome', stepsOf(page.reaches.playbooks), c, page.reaches.flows).map((step) =>
    isEmail(step.id) ? { ...step, detail: numbersOf(step.id, c) } : step,
  );

/**
 * Its numbers a week on: sent and replied, who signed up without a yes (skipped: never emailed),
 * and who never opened the last one (stopped: they get no more).
 */
const weekNumbers = (c: Common): NonNullable<PlaybookViewProps['numbers']> => {
  const w = WELCOME_WEEK;
  return {
    line: c.t('app.playbook.numbers.stopped', {
      sent: c.fmt(WELCOME_SENT),
      replied: c.fmt(w.replied),
      skipped: c.fmt(w.notAgreed),
      stopped: c.fmt(w.neverOpened.length),
    }),
    spent: c.t('app.playbook.numbers.spent', { spent: spentText(WELCOME_SENT, c) }),
    faces: w.next.map((x) => x.name),
  };
};

/** A week on: who never opened, and who signed up without a yes. */
function weekOf(c: Common): Partial<PlaybookSeriesProps> {
  const w = WELCOME_WEEK;
  return {
    counted: [
      c.t('app.welcome.neverOpened', { names: formatList(c.locale, w.neverOpened) }),
      c.t('app.welcome.notAgreed', { n: w.notAgreed }),
    ],
  };
}

/** The series' own part of its screen, and what it needs when it can't turn on. */
export function welcomeOf(
  page: Page,
  p: PlaybookRec,
  c: Common,
  dispatch: Dispatch,
): Partial<PlaybookViewProps> {
  if (p.id !== 'welcome') return {};
  const s = page.reaches.playbooks;
  const on = s.on.welcome;
  const old = page.reaches.flows.list.find((f) => f.id === OLD_WELCOME);
  if (!on && welcomeBlocked(page)) {
    return {
      status: 'cannot',
      need: {
        title: c.t('app.welcome.need.title'),
        body: c.t('app.welcome.need.body'),
        action: c.t('app.welcome.need.action'),
        onAction: c.go('events'),
      },
    };
  }
  const week = page.reaches.welcome.week;
  const next = week ? nextOf(page, c) : undefined;
  const takingOver = !on && old?.status === 'running';
  // The next emails cost more than she has: they wait whole, and go after she adds money.
  const short = next && on === 'on' && page.balance < costCents(WELCOME_WEEK.next.length);
  // Before it is on, the line names the flow it turns off and the sign-up playbooks it overlaps,
  // with what a new sign-up's first week comes to (PLAY-06).
  const takeover = page.reaches.welcome.tookOver
    ? c.t('app.welcome.tookOver', { flow: old?.name ?? '' })
    : [
        takingOver ? c.t('app.welcome.takeover', { flow: old?.name ?? '' }) : '',
        on ? '' : overlapOf(page, p, c),
      ]
        .filter(Boolean)
        .join(' ');
  const series: PlaybookSeriesProps = {
    takeover: takeover || undefined,
    cost: on
      ? undefined
      : c.t('app.welcome.cost', {
          count: WELCOME_EMAILS.length,
          each: fine(exactCents(WELCOME_EMAILS.length), c.locale),
          balance: c.money(page.balance),
        }),
    ...(week ? weekOf(c) : {}),
    next,
    short: short
      ? {
          title: c.t('app.welcome.short.title'),
          body: c.t('app.welcome.short.body', {
            balance: c.money(page.balance),
            count: WELCOME_WEEK.next.length,
          }),
          action:
            page.sendAs.viewer === 'owner'
              ? {
                  label: c.t('app.welcome.short.action'),
                  onPress: () => dispatch({ type: 'funds-add' }),
                }
              : undefined,
          only:
            page.sendAs.viewer === 'owner'
              ? undefined
              : c.t('app.welcome.short.only', { name: maya.firstName }),
        }
      : undefined,
  };
  return {
    series,
    // At the button: what it starts, and the flow it turns off so nobody gets two.
    turnOnHint: takingOver
      ? c.t('app.playbook.hint.takeover', { flow: old?.name ?? '' })
      : c.t('app.welcome.hint'),
    ...(week && on ? { steps: stepsWithNumbers(page, c), numbers: weekNumbers(c) } : {}),
  };
}
