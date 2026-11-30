import { useMe, useShell } from '@buffcore/app-shell';
import type { RouteOutput } from '@buffcore/contracts';
import { formatDate, formatMoney, type T } from '@buffcore/i18n';
import { useLocale, useT } from '@buffcore/i18n/react';
import { useAction, useRoute } from '@buffcore/sdk/react';
import { listLines } from 'channels-extension/contract';
import { getUpdateReplies } from 'flows-extension/reply-contract';
import {
  getUpdateResultPeople,
  getUpdateResults,
  type RESULT_KINDS,
  resumeSending,
} from 'flows-extension/results-contract';
import { getUpdate, getUpdateCard, listUpdates } from 'flows-extension/update-contract';
import { setupNext } from 'reach-extension/contract';
import type { ResultsReply } from './ResultsReplies.tsx';
import { resultFigures } from './results-figures.ts';
import { resumeAsk } from './resume-words.ts';
import { loadOf } from './topics.ts';
import type { UpdatePeopleViewProps } from './UpdatePeopleView.tsx';
import type { UpdateResultsViewProps } from './UpdateResultsView.tsx';
import { writeToUs } from './write-to-us.ts';

type Paused = NonNullable<RouteOutput<typeof getUpdateResults>['paused']>;

/** The ways a count opens into the people behind it: the ids the view uses, and what the server calls each. */
export type ResultKind = (typeof RESULT_KINDS)[number];
const KIND_OF: Record<string, ResultKind> = {
  opened: 'opened',
  clicked: 'clicked',
  replied: 'replied',
  bounced: 'bounced',
  spam: 'complained',
};
/** The words each list is called by (`app.people.*.<word>`): the same words as the count. */
const WORD_OF: Record<ResultKind, string> = {
  opened: 'opened',
  clicked: 'clicked',
  replied: 'replied',
  bounced: 'bounced',
  complained: 'spam',
};
/** A list's kind as its screen's address names it, or none when it is not one. */
export const kindOf = (word: string | undefined): ResultKind | undefined =>
  Object.values(KIND_OF).find((one) => one === word);

/** Her marketing flows that wait while sending is paused, by name, in a sentence: 'your flows "A" and "B"'. */
export function waitText(t: T, locale: string, names: readonly string[]): string {
  const quoted = names.map((name) => t('app.flows.quoted', { name }));
  const list = new Intl.ListFormat(locale, { style: 'long', type: 'conjunction' }).format(quoted);
  return t('app.flows.waitList', { n: names.length, names: list });
}

/** Why sending is paused, with the numbers, the rule they crossed and what waits: Home and Results say it the same. */
export function pausedBody(t: T, locale: string, paused: Paused): string {
  const n = (value: number) => new Intl.NumberFormat(locale).format(value);
  // Reach's team paused it (C-130): who, what waits and where to write; never why, and never the rule's numbers.
  if (paused.by === 'reach') {
    return t('app.results.pausedByReach.body', {
      flows: waitText(t, locale, paused.flows),
      support: paused.support,
    });
  }
  return t('app.results.paused.body', {
    bounced: n(paused.bounced),
    sent: n(paused.sent),
    complaints: n(paused.complained),
    bounceN: n(paused.rule.bouncedN),
    bouncePer: n(paused.rule.bouncedPer),
    spamN: n(paused.rule.complaintsN),
    spamPer: n(paused.rule.complaintsPer),
    stopped: n(paused.stopped),
    flows: waitText(t, locale, paused.flows),
  });
}

/** Where the results lead: back to the card, and each count to the people behind it. */
export interface ResultsGo {
  onBack: () => void;
  onList: (kind: ResultKind) => void;
  /** A reply that became a conversation opens it, by its ID. */
  onReply: (threadId: string) => void;
}

/**
 * The results of a sent update (`/flows/send/[id]/results`, C-016): delivered, opened, clicked, replies (each by name
 * with what it was taken as, C-023) and bounced, rolled up by `flows` from what `channels` says of the update's own emails.
 * When bounces or spam marks cross the workspace's threshold sending is paused, and this says why and what to do:
 * "Resume sending" asks first, naming what goes, to how many people and the most it takes, then lifts it. Opens and clicks are counted the day a provider reports them, so until then they are
 * zero and their lists are not offered.
 */
/** A reply's time, short: "Nov 19, 1:22 PM", with the year only when it isn't this year's. */
export function replyTime(locale: string, at: string, now: number): string {
  const year = new Date(at).getFullYear() === new Date(now).getFullYear();
  return new Intl.DateTimeFormat(locale, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    ...(year ? {} : { year: 'numeric' }),
  }).format(Date.parse(at));
}

export function useUpdateResults(id: string, go: ResultsGo): UpdateResultsViewProps {
  const t = useT();
  const { locale } = useLocale();
  const { api } = useShell();
  const me = useMe();
  const read = useRoute(api, getUpdateResults, { params: { id } });
  const update = useRoute(api, getUpdate, { params: { id } });
  const lines = useRoute(api, listLines, { query: { limit: 100 } });
  const said = useRoute(api, getUpdateReplies, { params: { id } });
  // Resuming changes the results, the card, the list and what Home says.
  const resume = useAction(api, resumeSending, [
    getUpdateResults.path,
    getUpdateCard.path,
    listUpdates.path,
    setupNext.path,
  ]);
  const data = read.data;
  const n = (value: number) => new Intl.NumberFormat(locale).format(value);
  const point = (key: string, value: number) => ({
    id: key,
    label: t(`app.results.step.${key}`),
    value,
    display: n(value),
  });
  const line = (lines.data?.items ?? []).find((one) => one.id === update.data?.update.lineId);
  const mailbox = me.user.email;
  const stopped = Boolean(data?.paused);
  const support = data?.paused?.by === 'reach' ? data.paused.support : '';
  // Each reply by name with what it was taken as (C-023); a conversation opens in the inbox.
  const replies: ResultsReply[] = (said.data?.replies ?? []).map((one) => ({
    id: one.id,
    name: one.name,
    kind: one.kind,
    words: one.words,
    time: replyTime(locale, one.at, Date.now()),
  }));
  const threads = new Map((said.data?.replies ?? []).map((one) => [one.id, one.threadId]));
  const list = (key: string, count: number, label: string, help?: string) =>
    count > 0 ? [{ id: key, label, count: n(count), ...(help ? { help } : {}) }] : [];
  return {
    subject: data?.subject ?? '',
    sent: data?.sentAt
      ? t('app.results.sent', {
          date: formatDate(locale, data.sentAt, { dateStyle: 'medium' }),
          people: n(data.sent),
        })
      : '',
    ...(data?.updatedAt
      ? {
          updated: t('app.results.updated', {
            when: formatDate(locale, data.updatedAt, { dateStyle: 'medium', timeStyle: 'short' }),
          }),
        }
      : {}),
    // Each count with its rate; what it took is the amount its line in her history shows.
    figures: resultFigures(
      t,
      locale,
      {
        sent: data?.sent ?? 0,
        delivered: data?.delivered ?? 0,
        opened: data?.opened ?? 0,
        clicked: data?.clicked ?? 0,
        replied: data?.replied ?? 0,
        bounced: data?.bounced ?? 0,
      },
      formatMoney(locale, data?.spentCents ?? 0, 'USD'),
    ),
    funnel: [
      point('sent', data?.sent ?? 0),
      point('delivered', data?.delivered ?? 0),
      point('opened', data?.opened ?? 0),
      point('clicked', data?.clicked ?? 0),
    ],
    repliesNote: t('app.results.repliesInbox', { line: line?.address ?? '' }),
    replies,
    lists: [
      ...list('opened', data?.opened ?? 0, t('design.results.opened')),
      ...list('clicked', data?.clicked ?? 0, t('design.results.clicked')),
      // Named in the replies below once there are some: the list of people stays for the ones before that.
      ...list(
        'replied',
        replies.length > 0 ? 0 : (data?.replied ?? 0),
        t('app.results.replies'),
        t('app.results.repliesHelp', { mailbox }),
      ),
      ...list(
        'bounced',
        data?.bounced ?? 0,
        t('app.results.bounced'),
        stopped ? t('app.results.stopped') : undefined,
      ),
      ...list(
        'spam',
        data?.complained ?? 0,
        t('app.results.complaints'),
        stopped ? t('app.results.stopped') : undefined,
      ),
    ],
    ...(data?.paused
      ? {
          paused: {
            title: t(
              data.paused.by === 'reach'
                ? 'app.results.pausedByReach.title'
                : 'app.results.paused.title',
            ),
            body: pausedBody(t, locale, data.paused),
            by: data.paused.by,
          },
        }
      : {}),
    // Resume asks first: what goes, to how many and the most it takes, then the flows that carry on (SEND-02).
    ...(data?.paused?.by === 'rule'
      ? {
          resume: resumeAsk(t, locale, {
            waiting: data.paused.waiting,
            flows: data.paused.flows.length,
            stopped: data.paused.stopped,
          }),
        }
      : {}),
    // Results has no Resume while Reach's team holds the pause; Write to us takes its place.
    ...(data?.paused?.by === 'reach' ? { onWrite: () => writeToUs(support) } : {}),
    load: loadOf(read.isPending || update.isPending, read.isError || resume.isError),
    onBack: go.onBack,
    onRetry: () => {
      resume.reset();
      void read.refetch();
      void update.refetch();
    },
    onResume: () => resume.isPending || resume.mutate({ body: {} }),
    onList: (key) => {
      const kind = KIND_OF[key];
      if (kind) go.onList(kind);
    },
    onReply: (replyId) => {
      const thread = threads.get(replyId);
      if (thread) go.onReply(thread);
    },
  };
}

/** How many are named on the first screen; the rest are behind "and N more". */
const SHOWN = 5;

/** Where a list of people leads: back to the results, and to one person. */
export interface ResultPeopleGo {
  onBack: () => void;
  onPerson: (id: string) => void;
}

/**
 * The people behind one count of the results (`/flows/send/[id]/results/[kind]`): by name, the first hundred and the
 * rest counted, each with why they are on it. Bounced and marked-as-spam lists say what Reach does about them.
 */
export function useResultPeople(
  id: string,
  kind: ResultKind,
  go: ResultPeopleGo,
): UpdatePeopleViewProps {
  const t = useT();
  const { locale } = useLocale();
  const { api } = useShell();
  const read = useRoute(api, getUpdateResultPeople, { params: { id }, query: { kind } });
  const word = WORD_OF[kind];
  const total = read.data?.total ?? 0;
  const named = (read.data?.people ?? []).map((one) => ({
    id: one.id,
    name: one.name,
    note: t(`app.people.note.${word}`),
  }));
  const more = total - Math.min(total, SHOWN);
  return {
    title: t(`app.people.title.${word}`, { n: new Intl.NumberFormat(locale).format(total) }),
    intro: t(`app.people.intro.${word}`),
    people: named.slice(0, SHOWN),
    ...(more > 0
      ? { more: t('app.people.more', { n: new Intl.NumberFormat(locale).format(more) }) }
      : {}),
    rest: named.slice(SHOWN),
    ...(kind === 'bounced' || kind === 'complained'
      ? { action: t('app.people.action.stopped') }
      : {}),
    load: loadOf(read.isPending, read.isError),
    onBack: go.onBack,
    onRetry: () => void read.refetch(),
    onPerson: go.onPerson,
  };
}
