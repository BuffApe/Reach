/** Topics, one topic, adding one, limits and the postal address: the store's page mapped onto the views. A person's grid is in `person-grid.ts`. */
import { LimitsView } from '../apps/app/src/screens/LimitsView.tsx';
import { PostalView } from '../apps/app/src/screens/PostalView.tsx';
import { TopicAddView } from '../apps/app/src/screens/TopicAddView.tsx';
import { TopicsView } from '../apps/app/src/screens/TopicsView.tsx';
import { TopicView } from '../apps/app/src/screens/TopicView.tsx';
import { shortFrom } from './consent-short.ts';
import { costText } from './cost-words.ts';
import { workspace } from './data/maya.ts';
import { moreNames } from './data/more-people.ts';
import { type Channel, type ConsentEntry, type Person, people } from './data/people.ts';
import { askableFor } from './data/roster.ts';
import { fatiguedAt, IMPORT_ON, IMPORT_YES, LIMITS, type Topic } from './data/topics.ts';
import { line, SEND_HOUR } from './data/update.ts';
import { dayAt } from './day-words.ts';
import { emailParts } from './email-parts.ts';
import { askAudience, waitingFlows } from './flow-audience.ts';
import { peopleNow, personNow } from './people-now.ts';
import { readsOnly } from './reads.ts';
import type { Common, Dispatch } from './screen-common.ts';
import { hourText } from './send-card.ts';
import type { Page } from './store.ts';
import { answerNow, topicsNow } from './topics-now.ts';
import { canAdd } from './topics-store.ts';

type Props = { page: Page; dispatch: Dispatch; c: Common };

/** A topic in words: a starter's name through `t()`, or the name she gave it. */
export const topicLabel = (x: Topic, c: Common) => x.name ?? c.t(`app.topics.name.${x.id}`);

/** A topic's name inside a sentence: lowercase, the way she would say it ("product updates"). */
export const topicInSentence = (x: Topic, c: Common) =>
  topicLabel(x, c).toLocaleLowerCase(c.locale);

/** The line a person reads about a topic: hers, or the default for a starter. */
export const topicAbout = (x: Topic, c: Common) =>
  x.about ?? (x.added ? '' : c.t(`app.topics.about.${x.id}`));

/**
 * What one person said about one channel now, as her list has them: someone who unsubscribed from
 * everything has stopped every channel, whatever they said before.
 */
export const entryNow = (person: Person, page: Page, channel: Channel): ConsentEntry =>
  (personNow(page.people, person.id) ?? person).consent[channel];

export function TopicsScreen({ page, dispatch, c }: Props) {
  const removed = page.topics.removed;
  return (
    <TopicsView
      readOnly={readsOnly(page).readOnly}
      rows={topicsNow(page).map((x) => ({
        id: x.id,
        label: topicLabel(x, c),
        agreed: c.fmt(x.agreed),
        none: x.from === 'none',
      }))}
      removed={removed ? (removed.name as string) : undefined}
      limit={c.t('app.topics.limitHelp', { limit: c.fmt(page.topics.limit) })}
      load={c.load}
      offline={c.offline}
      onBack={c.go('people')}
      onRetry={c.onRetry}
      onAdd={() => dispatch({ type: 'topics-add' })}
      onOpen={(id) => dispatch({ type: 'topics-open', id })}
      onPublic={() => dispatch({ type: 'topics-public' })}
      onRestore={() => dispatch({ type: 'topics-restore' })}
      onLimits={() => dispatch({ type: 'topics-limits' })}
    />
  );
}

/** One topic: who agreed by name, where the count comes from, its words and the ask. */
export function TopicScreen({ page, dispatch, c }: Props) {
  const { t, locale } = c;
  const t0 = page.topics;
  const all = topicsNow(page);
  const topic = all.find((x) => x.id === t0.open) ?? all[0];
  if (!topic) return null;
  const list = peopleNow(page.people);
  // Who agreed to this topic, from each one's record: their own choice, or their yes to email.
  const named = people.filter((x) => answerNow(x, page, topic.id).state === 'agreed');
  const more = topic.agreed - named.length;
  const counted = topic.from !== 'none';
  const label = topicLabel(topic, c);
  const saved = { name: topic.name ?? '', about: topic.about ?? '' };
  return (
    <TopicView
      readOnly={readsOnly(page).readOnly}
      title={label}
      count={
        counted
          ? t('app.topic.count', { agreed: c.fmt(topic.agreed), total: c.fmt(page.people.total) })
          : t('app.topic.countNone')
      }
      from={
        topic.from === 'import'
          ? t('app.topic.fromImport', {
              date: dayAt(locale, IMPORT_ON),
            })
          : t(counted ? 'app.topic.fromAnswers' : 'app.topic.fromNone')
      }
      people={named.map((x) => {
        const e = answerNow(x, page, topic.id);
        return {
          id: x.id,
          name: x.name,
          source:
            e.from && e.at
              ? t('app.topic.source', {
                  from: shortFrom(e.from),
                  date: dayAt(locale, e.at),
                })
              : t('app.consent.noSource'),
        };
      })}
      more={more > 0 ? t('app.topic.more', { n: c.fmt(more) }) : undefined}
      rest={moreNames(
        Math.max(0, more),
        people.map((x) => x.name),
      ).map((name, i) => ({
        id: `more-${i}`,
        name,
        source: t('app.topic.source', {
          from: shortFrom(IMPORT_YES),
          date: dayAt(locale, IMPORT_ON),
        }),
      }))}
      editName={t0.editName}
      editAbout={t0.editAbout}
      changed={t0.editName.trim() !== saved.name || t0.editAbout.trim() !== saved.about}
      canSave={!topic.added || t0.editName.trim() !== ''}
      removable={topic.added}
      ask={
        topic.askable > 0
          ? {
              who: t('app.topic.askWho', { n: topic.askable }),
              when: t('app.topic.ask.when', { time: hourText(c, SEND_HOUR) }),
              cost: costText(topic.askable, c),
              asked: t0.asked.includes(topic.id),
              topic: topicInSentence(topic, c),
              // Only people who agreed to email and haven't answered about it; whom it skips and
              // why, a tap away.
              audience: askAudience(
                'topic',
                list.filter((x) => askableFor(x, topic.id)),
                list.filter((x) => !askableFor(x, topic.id)),
                c,
                topic.id,
              ),
              // The ask itself, as it arrives: from her main line, in her layout.
              email: {
                ...emailParts(page, c, line.address, false),
                from: line.address,
                subject: t('app.topic.ask.subject', { topic: topicInSentence(topic, c) }),
                body: t('app.topic.ask.emailBody', {
                  topic: topicInSentence(topic, c),
                  about: topicAbout(topic, c) || t('app.topic.ask.noAbout'),
                }),
              },
            }
          : undefined
      }
      load={c.load}
      offline={c.offline}
      onBack={c.go('topics')}
      onRetry={c.onRetry}
      onName={(name) => dispatch({ type: 'topics-edit-name', name })}
      onAbout={(about) => dispatch({ type: 'topics-edit-about', about })}
      onSave={() => dispatch({ type: 'topics-edit-save' })}
      onPerson={(id) => dispatch({ type: 'people-open', id })}
      // No `onAsk`: an ask can't send yet, so the build draws none of it (PEOPLE-02).
      onRemove={() => dispatch({ type: 'topics-remove' })}
    />
  );
}

export function TopicAddScreen({ page, dispatch, c }: Props) {
  const draft = page.topics.draft;
  return (
    <TopicAddView
      name={draft}
      about={page.topics.draftAbout}
      taken={draft.trim() !== '' && !canAdd(page.topics, page.people.consent.email.agreed)}
      load={c.load}
      offline={c.offline}
      onBack={c.go('topics')}
      onRetry={c.onRetry}
      onName={(name) => dispatch({ type: 'topics-name', name })}
      onAbout={(about) => dispatch({ type: 'topics-about', about })}
      onSave={() => dispatch({ type: 'topics-save' })}
    />
  );
}

/** The most emails one person gets in a week: the limit the update card's check uses. */
export function LimitsScreen({ page, dispatch, c }: Props) {
  const limit = page.topics.limit;
  const n = fatiguedAt(limit);
  return (
    <LimitsView
      limit={limit}
      options={LIMITS.map((x) => ({
        id: String(x),
        label: c.t('app.limits.option', { n: c.fmt(x) }),
      }))}
      atLimit={
        n > 0
          ? c.t('app.limits.at', { n, limit: c.fmt(limit) })
          : c.t('app.limits.none', { limit: c.fmt(limit) })
      }
      load={c.load}
      offline={c.offline}
      onBack={c.go(page.send.drafted ? 'update-card' : 'topics')}
      onRetry={c.onRetry}
      onLimit={(next) => dispatch({ type: 'topics-limit', limit: next })}
    />
  );
}

export function PostalScreen({ page, dispatch, c }: Props) {
  return (
    <PostalView
      address={page.topics.address}
      saved={page.topics.addressSaved}
      business={workspace.name}
      signature={line.signature}
      waits={waitingFlows(page, c)}
      load={c.load}
      offline={c.offline}
      onBack={c.go(page.send.fixing ? 'update-card' : 'more')}
      onRetry={c.onRetry}
      onAddress={(address) => dispatch({ type: 'topics-address', address })}
      onSave={() => dispatch({ type: 'topics-address-save' })}
      onLook={c.go('look')}
    />
  );
}
