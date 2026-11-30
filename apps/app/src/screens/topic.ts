import { useShell } from '@buffcore/app-shell';
import type { RouteOutput } from '@buffcore/contracts';
import { formatMoney, type T } from '@buffcore/i18n';
import { useLocale, useT } from '@buffcore/i18n/react';
import { useAction, useRoute } from '@buffcore/sdk/react';
import { listDomains, listLines, quote } from 'channels-extension/contract';
import { changeTopic, getTopic, removeTopic } from 'contacts-extension/contract';
import { linesFor } from 'reach-extension/lines-page';
import { useState } from 'react';
import { shortHeard } from './consent-words.ts';
import { failedOf } from './failed.tsx';
import { dayTime } from './formats.ts';
import type { TopicViewProps } from './TopicView.tsx';
import { topicInSentence, topicLabel } from './topic-words.ts';
import { loadOf } from './topics.ts';

type Skipped = RouteOutput<typeof getTopic>['ask']['named'][number];

/** How many of the people who agreed are named before "and N more". */
const NAMED_FIRST = 8;
/** The hour an ask goes, in each person's own time (ten in the morning). */
const ASK_HOUR = 10;

/** Why someone is skipped, in the words their record uses (a stop, a yes they already said, a no, or nothing yet). */
const whyWords = (t: T, locale: string, who: Skipped): string => {
  const date = who.at ? dayTime(locale, who.at, Date.now()) : '';
  return who.state === 'stopped'
    ? t('app.flows.why.stopped', { date })
    : who.state === 'agreed'
      ? t('app.flows.why.yes', { date })
      : t(who.state === 'not-agreed' ? 'app.flows.why.no' : 'app.flows.why.unknown');
};

/**
 * One topic (C-059): who agreed, by name, where each yes came from, the ask to people who agreed to
 * email and have not answered (with whom it skips and why), and the words she can change. The ask
 * waits for her own address, as on Who agreed, and goes out with the sends that come next.
 */
export function useTopic(
  key: string,
  onRemoved: (name: string) => void,
): Omit<TopicViewProps, 'onBack' | 'onPerson' | 'onAsk' | 'onAskUndo' | 'offline'> {
  const t = useT();
  const { locale } = useLocale();
  const { api } = useShell();
  const read = useRoute(api, getTopic, { params: { key } });
  const change = useAction(api, changeTopic);
  const remove = useAction(api, removeTopic);
  const lines = useRoute(api, listLines, { query: { limit: 100 } });
  const domains = useRoute(api, listDomains, { query: { limit: 100 } });
  const [typed, setTyped] = useState<{ key: string; name?: string; about?: string }>({ key });
  const data = read.data;
  const topic = data?.topic;
  const mine = typed.key === key ? typed : { key };
  // What she is typing, or what is saved: a starter with no name of her own shows an empty field.
  const editName = mine.name ?? topic?.name ?? '';
  const editAbout = mine.about ?? topic?.about ?? '';
  const n = (value: number) => new Intl.NumberFormat(locale).format(value);
  const when = (iso: string | null) => (iso ? dayTime(locale, iso, Date.now()) : '');
  const named = (data?.people ?? []).map((who) => ({
    id: who.id,
    name: who.name || t('app.people.unnamed'),
    // Where their yes came from and when, in a row's one short line ("Your import · Nov 15").
    source:
      shortHeard(t, locale, {
        state: 'agreed',
        source: who.source,
        evidence: who.evidence,
        at: who.at,
      }) ?? t('app.consent.noSource'),
  }));
  const agreed = topic?.agreed ?? 0;
  const first = named.slice(0, NAMED_FIRST);
  const more = agreed - first.length;
  // The rest are named on a tap only when all of them came; a bigger list is counted, not listed.
  const complete = named.length === agreed;
  const askable = topic?.askable ?? 0;
  const { note, rows } = linesFor(lines.data?.items ?? [], domains.data?.items ?? []);
  const sender = rows.find((row) => row.status === 'ready')?.line;
  const price = useRoute(
    api,
    quote,
    { query: { lineId: sender?.id ?? '', count: Math.max(askable, 1) } },
    { enabled: note === 'ready' && Boolean(sender) && askable > 0 },
  );
  const label = topic ? topicLabel(t, topic) : '';
  const saved = { name: topic?.name ?? '', about: topic?.about ?? '' };
  return {
    title: label,
    count:
      topic && topic.from !== 'none'
        ? t('app.topic.count', { agreed: n(agreed), total: n(data?.total ?? 0) })
        : t('app.topic.countNone'),
    from:
      topic?.from === 'import'
        ? t('app.topic.fromImport', { date: when(topic.at) })
        : topic?.from === 'events'
          ? t('app.topic.fromEvents', { date: when(topic.at) })
          : t(topic?.from === 'answers' ? 'app.topic.fromAnswers' : 'app.topic.fromNone'),
    people: first,
    more: more > 0 ? t('app.topic.more', { n: n(more) }) : undefined,
    rest: complete ? named.slice(NAMED_FIRST) : undefined,
    editName,
    editAbout,
    changed: editName.trim() !== saved.name || editAbout.trim() !== saved.about,
    canSave: topic?.starter !== false || editName.trim() !== '',
    removable: topic?.starter === false,
    // Only people who agreed to email and have not answered about it; whom it skips and why is a tap away.
    ask:
      topic && data && askable > 0 && price.data
        ? {
            who: t('app.topic.askWho', { n: askable }),
            when: t('app.topic.ask.when', {
              time: new Intl.DateTimeFormat(locale, { hour: 'numeric' }).format(
                new Date(2026, 0, 1, ASK_HOUR),
              ),
            }),
            cost: t('app.cost.atMost', {
              amount: formatMoney(locale, Math.max(1, Math.ceil(price.data.costCents)), 'USD'),
            }),
            asked: false,
            topic: topicInSentence(t, locale, topic),
            audience: {
              rule: t('app.ask.audience.topic'),
              counts: t('app.ask.audience.counts', {
                to: data.ask.people,
                skipped: data.ask.skipped,
              }),
              skipped: data.ask.named.map((who) =>
                t('app.flows.why', {
                  name: who.name || t('app.people.unnamed'),
                  why: whyWords(t, locale, who),
                }),
              ),
            },
          }
        : undefined,
    load: loadOf(read.isPending, read.isError),
    // A save or a removal that didn't go through is a toast over the topic, which stays as it was.
    failed: failedOf(t, change.error, remove.error),
    onFailedDismiss: () => {
      change.reset();
      remove.reset();
    },
    onRetry: () => void read.refetch(),
    onName: (name) => setTyped({ ...mine, name }),
    onAbout: (about) => setTyped({ ...mine, about }),
    onSave: () => {
      if (change.isPending) return;
      change.mutate(
        { params: { key }, body: { name: editName.trim(), about: editAbout.trim() } },
        { onSuccess: () => setTyped({ key }) },
      );
    },
    onRemove: () => {
      if (remove.isPending) return;
      remove.mutate({ params: { key } }, { onSuccess: () => onRemoved(label) });
    },
  };
}
