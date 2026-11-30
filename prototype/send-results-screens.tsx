/** The people behind a count, and the results with a pause on bounces (C-013 to C-016), on the views. */
import { formatDate } from '@buffcore/i18n';
import { resultFigures } from '../apps/app/src/screens/results-figures.ts';
import { resumeAsk } from '../apps/app/src/screens/resume-words.ts';
import { UpdatePeopleView } from '../apps/app/src/screens/UpdatePeopleView.tsx';
import { UpdateResultsView } from '../apps/app/src/screens/UpdateResultsView.tsx';
import { SUPPORT_EMAIL } from './data/console-sending.ts';
import { moreNames } from './data/more-people.ts';
import { hueFor, type Person, people } from './data/people.ts';
import { WAITING_UPDATE } from './data/resume.ts';
import { everyone, topicEntry } from './data/roster.ts';
import {
  type ListKind,
  line,
  named,
  PAUSE_AT,
  results,
  risky,
  SEND_ON,
  suppressed,
  UPDATED_AT,
} from './data/update.ts';
import { marketingOn, waitingFlows } from './flow-audience.ts';
import { peopleNow } from './people-now.ts';
import { repliesOf } from './replies-props.ts';
import type { Common, Dispatch } from './screen-common.ts';
import { takenOf } from './send-card.ts';
import { gateNow, updateNow } from './send-gate.ts';
import type { Page } from './store.ts';
import { topicsNow } from './topics-now.ts';
import { entryNow, topicLabel } from './topics-screens.tsx';
import { writeToUs } from './write-to-us.ts';

type Props = { page: Page; dispatch: Dispatch; c: Common };

const DAY = 24 * 60 * 60 * 1000;

/** The first few behind a count, as faces before it: from the named lists, each in their own hue. */
const facesOf = (kind: keyof typeof named) =>
  named[kind].slice(0, 3).map((n) => ({ name: n.who, hue: hueFor(n.who) }));

/** The named people for a count, each with why, and how many the count has in all. */
function rowsOf(
  kind: ListKind,
  page: Page,
  c: Common,
): { rows: Person[]; notes: string[]; total: number; all?: boolean } {
  const { t, locale } = c;
  const gate = gateNow(page);
  const email = (x: Person) => entryNow(x, page, 'email');
  const source = (x: Person) => {
    const e = email(x);
    return e.from && e.at
      ? t('app.topic.source', {
          from: e.from,
          date: formatDate(locale, e.at, { dateStyle: 'medium' }),
        })
      : t('app.consent.unknown');
  };
  // Everyone it goes to, and every beta user it skips, from her list as the page has it.
  const u = updateNow(page);
  const list = peopleNow(page.people);
  if (kind === 'recipients') {
    const rows = gate.agreed > 0 ? list.filter((x) => u.to.includes(x.id)) : [];
    return { rows, notes: rows.map(source), total: gate.reach, all: true };
  }
  if (kind === 'unagreed') {
    const rows = list.filter((x) => u.skipped.includes(x.id));
    // Why each is skipped, in the same words as their record about this topic: hasn't answered,
    // said no (on their page, say), or asked us to stop.
    const why = (x: Person) => {
      const e = topicEntry(x, page.send.topic);
      return e.state === 'unknown' || !e.at
        ? t('app.consent.unknown')
        : t('app.consent.source', {
            from: t(`app.consent.${e.state === 'stopped' ? 'stopped' : 'notAgreed'}`),
            date: formatDate(locale, e.at, { dateStyle: 'medium' }),
          });
    };
    return { rows, notes: rows.map(why), total: gate.skipped, all: true };
  }
  const r = page.send.risky ? risky : results;
  // The replies are named one by one, as many as came (C-023); the other lists name a few.
  const names = kind === 'replied' ? named.replied.slice(0, r.replies) : named[kind];
  const pool = kind === 'replied' ? everyone : people;
  const rows = names.flatMap((n) => pool.find((x) => x.name === n.who) ?? []);
  const counts: Record<string, number> = {
    fatigued: gate.fatigued,
    opened: r.opened,
    clicked: r.clicked,
    replied: r.replies,
    bounced: r.bounced,
    spam: r === risky ? risky.complaints : 0,
  };
  return {
    rows,
    notes: names.map((n) => t(`app.people.note.${n.note}`)),
    total: counts[kind] ?? 0,
  };
}

export function UpdatePeopleScreen({ page, dispatch, c }: Props) {
  const { t } = c;
  const kind = page.send.list;
  const found = rowsOf(kind, page, c);
  // A whole list shows its first few, and the rest of the same list behind "and N more".
  const shown = found.all ? 5 : found.rows.length;
  const rows = found.rows.slice(0, shown);
  const notes = found.notes;
  const total = found.total;
  const more = total - rows.length;
  // The rest behind the count, by name, each with its own reason (or one like the named ones').
  const rest = found.all
    ? found.rows.slice(shown, total).map((x, i) => ({
        id: x.id,
        name: x.name,
        note: notes[shown + i] ?? '',
        hue: hueFor(x.name),
      }))
    : moreNames(
        Math.max(0, more),
        people.map((x) => x.name),
      ).map((name, i) => ({
        id: `more-${i}`,
        name,
        note: notes[i % notes.length] ?? '',
        hue: hueFor(name),
      }));
  const empty = kind === 'recipients' && rows.length === 0;
  const stops = kind === 'bounced' || kind === 'spam';
  const cta =
    kind === 'unagreed' || empty
      ? { label: t('app.card.tooMany.ask'), onPress: c.go('consent') }
      : kind === 'fatigued'
        ? { label: t('app.gate.fatigue.fix'), onPress: () => dispatch({ type: 'topics-limits' }) }
        : undefined;
  return (
    <UpdatePeopleView
      title={t(`app.people.title.${kind}`, { n: c.fmt(total) })}
      intro={t(`app.people.intro.${kind}`, { n: c.fmt(total) })}
      people={rows.map((x, i) => ({
        id: x.id,
        name: x.name,
        note: notes[i] ?? '',
        hue: hueFor(x.name),
      }))}
      more={more > 0 ? t('app.people.more', { n: c.fmt(more) }) : undefined}
      rest={rest}
      action={stops ? t('app.people.action.stopped') : undefined}
      cta={cta}
      topics={
        kind === 'recipients'
          ? {
              options: topicsNow(page).map((x) => ({ id: x.id, label: topicLabel(x, c) })),
              selected: page.send.topic,
              onSelect: (topic) => dispatch({ type: 'send-topic', topic }),
            }
          : undefined
      }
      load={c.load}
      offline={c.offline}
      onBack={c.go(page.send.listFrom)}
      onRetry={c.onRetry}
      onPerson={(id) => dispatch({ type: 'people-open', id })}
    />
  );
}

export function ResultsScreen({ page, dispatch, c }: Props) {
  const { t } = c;
  const risk = page.send.risky;
  const r = risk ? risky : results;
  const spam = r === risky ? risky.complaints : 0;
  const point = (id: string, value: number) => ({
    id,
    label: t(`app.results.step.${id}`),
    value,
    display: c.fmt(value),
  });
  const opens = r.byDay;
  return (
    <UpdateResultsView
      subject={page.send.subject}
      sent={t('app.results.sent', {
        date: formatDate(c.locale, SEND_ON, { dateStyle: 'medium' }),
        people: c.fmt(r.sent),
      })}
      updated={t('app.results.updated', {
        when: formatDate(c.locale, UPDATED_AT, { dateStyle: 'medium', timeStyle: 'short' }),
      })}
      // Each count with its rate; what it took is its line in her history, as the balance shows.
      figures={resultFigures(
        t,
        c.locale,
        { ...r, replied: r.replies },
        c.money(takenOf(page) ?? 0),
      )}
      funnel={[
        point('sent', r.sent),
        point('delivered', r.delivered),
        point('opened', r.opened),
        point('clicked', r.clicked),
      ]}
      // Replies land in the inbox now, each linked to the update and listed below (C-023).
      repliesNote={t('app.results.repliesInbox', { line: line.address })}
      replies={repliesOf(r.replies, c)}
      onReply={c.go('inbox')}
      days={opens.map((value, i) => ({
        id: `d${i}`,
        label: formatDate(c.locale, new Date(Date.parse(SEND_ON) + i * DAY).toISOString(), {
          dateStyle: 'medium',
        }),
        value,
        display: c.fmt(value),
      }))}
      lists={[
        { id: 'opened', label: t('design.results.opened'), count: c.fmt(r.opened) },
        { id: 'clicked', label: t('design.results.clicked'), count: c.fmt(r.clicked) },
        {
          id: 'bounced',
          label: t('app.results.bounced'),
          count: c.fmt(r.bounced),
          help: risk ? t('app.results.stopped') : undefined,
        },
        ...(spam > 0
          ? [
              {
                id: 'spam',
                label: t('app.results.complaints'),
                count: c.fmt(spam),
                help: t('app.results.stopped'),
              },
            ]
          : []),
      ].map((x) => ({ ...x, faces: facesOf(x.id as keyof typeof named) }))}
      paused={
        page.send.paused && page.send.pausedBy === 'reach'
          ? {
              title: t('app.results.pausedByReach.title'),
              body: t('app.results.pausedByReach.body', {
                flows: waitingFlows(page, c),
                support: SUPPORT_EMAIL,
              }),
              by: 'reach' as const,
            }
          : page.send.paused
            ? {
                title: t('app.results.paused.title'),
                body: t('app.results.paused.body', {
                  bounced: c.fmt(risky.bounced),
                  sent: c.fmt(risky.sent),
                  complaints: c.fmt(risky.complaints),
                  bounceN: c.fmt(PAUSE_AT.bounced.n),
                  bouncePer: c.fmt(PAUSE_AT.bounced.per),
                  spamN: c.fmt(PAUSE_AT.complaints.n),
                  spamPer: c.fmt(PAUSE_AT.complaints.per),
                  stopped: c.fmt(suppressed),
                  flows: waitingFlows(page, c),
                }),
              }
            : undefined
      }
      // Resume asks first (SEND-02): Thursday's update and its people, the most it takes, then her flows.
      resume={resumeAsk(c.t, c.locale, {
        waiting: WAITING_UPDATE,
        flows: marketingOn(page.reaches.flows.list).length,
        stopped: suppressed,
      })}
      load={c.load}
      offline={c.offline}
      onBack={c.go('update-card')}
      onRetry={c.onRetry}
      onResume={() => dispatch({ type: 'send-resume' })}
      onWrite={writeToUs}
      onList={(id) => dispatch({ type: 'send-list', kind: id as ListKind })}
    />
  );
}
