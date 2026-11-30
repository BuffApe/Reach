import type { Ctx } from '@buffcore/server';
import { becameOf, mayContact, type Standings, standingOf, standingsOf } from './consent.ts';
import { type Consent, ConsentEntity, ContactEntity } from './entity.ts';
import type { ConsentChannel, Standing } from './vocabulary.ts';

/** What a person last said about each topic on each channel; a topic with no entry is one they have not answered. */
export type TopicAnswers = Map<string, Partial<Record<ConsentChannel, Consent>>>;

/**
 * What each person said about each topic, from the append-only history: the latest answer for a
 * topic on a channel stands. A merged person answers for every record merged into them. Only people
 * with an answer are in the map. With `ids`, only those people are read.
 */
export async function topicAnswersOf(
  ctx: Ctx,
  accountId: string,
  ids?: readonly string[],
): Promise<Map<string, TopicAnswers>> {
  const { becomes, merged } = await becameOf(ctx, accountId);
  const wanted = ids ? new Set(ids) : null;
  const records = ids ? [...ids, ...merged.filter((id) => wanted?.has(becomes(id)))] : null;
  const rows = await ctx.em.find(
    ConsentEntity,
    { accountId, topic: { $ne: null }, ...(records ? { contactId: { $in: records } } : {}) },
    { orderBy: { at: 'asc', id: 'asc' } },
  );
  const answers = new Map<string, TopicAnswers>();
  for (const row of rows) {
    const person = becomes(row.contactId);
    const topics = answers.get(person) ?? new Map();
    topics.set(row.topic as string, { ...topics.get(row.topic as string), [row.channel]: row });
    answers.set(person, topics);
  }
  return answers;
}

/** What one answer is: the standing it makes, and the row that says it (none when they have not answered). */
export interface TopicStanding {
  state: Standing;
  said: Consent | null;
}

/**
 * Where a person stands on one topic on one channel. A stop (from everything) stands over every
 * topic, and so does a no to the channel; a yes to a topic only counts while they stand agreed to
 * the channel itself. Otherwise it is what they last said about the topic, or that they have not
 * answered: never a yes by default.
 */
export function topicStanding(
  channels: Standings | undefined,
  topics: TopicAnswers | undefined,
  channel: ConsentChannel,
  topic: string,
): TopicStanding {
  const channelState = standingOf(channels, channel);
  if (channelState !== 'agreed') {
    return { state: channelState, said: channels?.[channel] ?? null };
  }
  const said = topics?.get(topic)?.[channel] ?? null;
  return { state: said?.state ?? 'unknown', said };
}

/**
 * The people who may be sent to on a channel: everyone whose standing is an agreement. With a topic,
 * only those who also agreed to that topic. (The caller has checked the topic is one of hers.)
 */
export async function sendableIds(
  ctx: Ctx,
  accountId: string,
  channel: ConsentChannel,
  topic?: string,
) {
  const channels = await standingsOf(ctx, accountId);
  const answers = topic ? await topicAnswersOf(ctx, accountId) : null;
  // Someone whose forget waits out its hold (C-042) is sent no update, whatever they agreed to.
  const holding = new Set(
    (await ctx.em.find(ContactEntity, { accountId, forgetAt: { $ne: null } })).map((row) => row.id),
  );
  return [...channels].flatMap(([id, said]) => {
    const may = topic
      ? topicStanding(said, answers?.get(id), channel, topic).state === 'agreed'
      : mayContact(said, channel);
    return may && !holding.has(id) ? [id] : [];
  });
}
