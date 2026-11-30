import { type Ctx, notFound } from '@buffcore/server';
import { standingOf, standingsOf } from './consent.ts';
import { AddressEntity, type Consent, type Contact, ContactEntity } from './entity.ts';
import type { Caller } from './roles.ts';
import { type TopicAnswers, topicAnswersOf, topicStanding } from './topic-consent.ts';
import { type LiveTopic, liveTopics, topicOf } from './topics.ts';
import {
  ASK_SKIPPED_SHOWN,
  CONSENT_CHANNELS,
  TOPIC_PEOPLE_SHOWN,
  type TopicFrom,
} from './vocabulary.ts';

/** Who is in her list and where each stands on each topic by email: what every count below is read from. */
async function everyone(ctx: Ctx, accountId: string) {
  const [people, emails, channels, answers, topics] = await Promise.all([
    ctx.em.find(
      ContactEntity,
      { accountId, mergedIntoId: null, forgetAt: null },
      { orderBy: { fullName: 'asc' } },
    ),
    ctx.em.find(AddressEntity, { accountId, channel: 'email' }),
    standingsOf(ctx, accountId),
    topicAnswersOf(ctx, accountId),
    liveTopics(ctx, accountId),
  ]);
  const hasEmail = new Set(emails.map((row) => row.contactId));
  // Named as the list names them: by name, else by their primary email.
  const nameOf = (person: Contact) =>
    person.fullName ||
    emails.find((row) => row.contactId === person.id && row.isPrimary)?.addressText ||
    '';
  const standing = (person: Contact, topic: string) =>
    topicStanding(channels.get(person.id), answers.get(person.id), 'email', topic);
  // An ask about a topic goes to people who agreed to email and have not answered about that topic.
  const askable = (person: Contact, topic: string) =>
    hasEmail.has(person.id) &&
    standingOf(channels.get(person.id), 'email') === 'agreed' &&
    standing(person, topic).state === 'unknown';
  return { people, nameOf, standing, askable, topics };
}

type Everyone = Awaited<ReturnType<typeof everyone>>;

/** Where a count comes from: the file she brought in, her product's events, or their own answers. */
function whereFrom(said: readonly Consent[]): { from: TopicFrom; at: string | null } {
  const kind = (sources: readonly Consent['source'][]) =>
    said.filter((row) => sources.includes(row.source));
  const own = [
    { from: 'import' as const, rows: kind(['import', 'owner']) },
    { from: 'events' as const, rows: kind(['event']) },
    { from: 'answers' as const, rows: kind(['signup', 'reply', 'page']) },
  ].find(({ rows }) => rows.length > 0);
  if (!own) return { from: 'none', at: null };
  const latest = Math.max(...own.rows.map((row) => row.at.getTime()));
  return { from: own.from, at: new Date(latest).toISOString() };
}

/** One topic's numbers: who agreed, who could be asked, and where the count comes from. */
function rowOf(all: Everyone, topic: LiveTopic) {
  const agreed = all.people.flatMap((person) => {
    const { state, said } = all.standing(person, topic.slug);
    return state === 'agreed' && said ? [said] : [];
  });
  return {
    ...topicOf(topic),
    agreed: agreed.length,
    askable: all.people.filter((person) => all.askable(person, topic.slug)).length,
    ...whereFrom(agreed),
  };
}

/** Her topics with how many agreed to each by email. */
export async function topicsSummary(ctx: Ctx, caller: Caller) {
  const all = await everyone(ctx, caller.accountId);
  return { total: all.people.length, topics: all.topics.map((topic) => rowOf(all, topic)) };
}

/** One topic: who agreed by name, where each yes came from, and the ask with whom it skips and why. */
export async function topicDetail(ctx: Ctx, caller: Caller, key: string) {
  const { accountId } = caller;
  const all = await everyone(ctx, accountId);
  const topic = all.topics.find((one) => one.slug === key);
  if (!topic) throw notFound();
  const people = all.people.flatMap((person) => {
    const { state, said: row } = all.standing(person, key);
    return state === 'agreed' && row
      ? [
          {
            id: person.id,
            name: all.nameOf(person),
            source: row.source,
            evidence: row.evidence,
            at: row.at.toISOString(),
          },
        ]
      : [];
  });
  const skipped = all.people.filter((person) => !all.askable(person, key));
  return {
    topic: rowOf(all, topic),
    total: all.people.length,
    people: people.slice(0, TOPIC_PEOPLE_SHOWN),
    ask: {
      people: all.people.length - skipped.length,
      skipped: skipped.length,
      named: skipped.slice(0, ASK_SKIPPED_SHOWN).map((person) => {
        const { state, said } = all.standing(person, key);
        return {
          id: person.id,
          name: all.nameOf(person),
          state,
          at: said?.at.toISOString() ?? null,
        };
      }),
    },
  };
}

/** What one person said about each of her topics on each channel: a stop or a no to the channel reads on every topic. */
export function topicsOfPerson(
  topics: readonly LiveTopic[],
  channels: Parameters<typeof topicStanding>[0],
  answers: TopicAnswers | undefined,
) {
  return topics.map((topic) => ({
    ...topicOf(topic),
    channels: CONSENT_CHANNELS.map((channel) => {
      const { state, said } = topicStanding(channels, answers, channel, topic.slug);
      return {
        channel,
        state,
        source: said?.source ?? null,
        evidence: said?.evidence ?? null,
        at: said?.at.toISOString() ?? null,
      };
    }),
  }));
}

/** One person's topics, read from their own answers and the channel's. */
export async function personTopics(ctx: Ctx, accountId: string, personId: string) {
  const [topics, channels, answers] = await Promise.all([
    liveTopics(ctx, accountId),
    standingsOf(ctx, accountId, [personId]),
    topicAnswersOf(ctx, accountId, [personId]),
  ]);
  return topicsOfPerson(topics, channels.get(personId), answers.get(personId));
}
