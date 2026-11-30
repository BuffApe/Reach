import { uuidv7 } from '@buffcore/db';
import { type Ctx, flushOrConflict, notFound } from '@buffcore/server';
import type { z } from 'zod';
import { type Topic, TopicEntity } from './entity.ts';
import { type Caller, refuse } from './roles.ts';
import type { addTopic, changeTopic } from './topic-contract.ts';
import { AGAIN, STARTER_TOPICS } from './vocabulary.ts';

/** A topic as she has it now: its key, her words for it (empty on a starter she has not renamed), and whether it started with her. */
export interface LiveTopic {
  slug: string;
  name: string;
  about: string;
  starter: boolean;
}

const live = (row: Pick<Topic, 'slug' | 'name' | 'about' | 'starter'>): LiveTopic => ({
  slug: row.slug,
  name: row.name,
  about: row.about,
  starter: row.starter,
});

/**
 * Her topics: the three she started with, in their order, then the ones she added, oldest first.
 * A starter has no row until she renames or describes it; one she added and removed is not here.
 */
export async function liveTopics(ctx: Ctx, accountId: string): Promise<LiveTopic[]> {
  const rows = await ctx.em.find(
    TopicEntity,
    { accountId },
    { orderBy: { createdAt: 'asc', id: 'asc' } },
  );
  const starters = STARTER_TOPICS.map(
    (slug) => rows.find((row) => row.slug === slug) ?? { slug, name: '', about: '', starter: true },
  );
  const added = rows.filter((row) => !row.starter && !row.removedAt);
  return [...starters, ...added].map(live);
}

/** Is this one of her topics now? A removed one, or a word that was never one, is not. */
export async function isLiveTopic(ctx: Ctx, accountId: string, slug: string): Promise<boolean> {
  return (await liveTopics(ctx, accountId)).some((topic) => topic.slug === slug);
}

/** A topic as the contract says it: no name when it is a starter she has not renamed (it is named in the reader's language). */
export const topicOf = (topic: LiveTopic) => ({
  key: topic.slug,
  name: topic.name || null,
  about: topic.about || null,
  starter: topic.starter,
});

/** Does another of her topics already go by this name, however it is capitalised? */
async function nameTaken(ctx: Ctx, accountId: string, name: string, except?: string) {
  const wanted = name.toLowerCase();
  return (await liveTopics(ctx, accountId)).some(
    (topic) => topic.slug !== except && topic.name !== '' && topic.name.toLowerCase() === wanted,
  );
}

const rowOf = (ctx: Ctx, accountId: string, slug: string) =>
  ctx.em.findOne(TopicEntity, { accountId, slug });

/** Add a topic of her own. Nobody is added to it: every yes has to be said. */
export async function createTopic(ctx: Ctx, caller: Caller, body: z.infer<typeof addTopic.body>) {
  if (await nameTaken(ctx, caller.accountId, body.name))
    throw refuse(409, 'contacts.errors.topicTaken');
  const row = ctx.em.create(TopicEntity, {
    accountId: caller.accountId,
    slug: uuidv7(),
    name: body.name,
    about: body.about,
    starter: false,
    removedAt: null,
  });
  await flushOrConflict(ctx.em, AGAIN);
  return { topic: topicOf(live(row)) };
}

/**
 * Change a topic's name and the line her people read. A topic she added always has a name; a starter
 * with none keeps the one it came with. Changing nothing writes nothing.
 */
export async function editTopic(
  ctx: Ctx,
  caller: Caller,
  slug: string,
  body: z.infer<typeof changeTopic.body>,
) {
  const { accountId } = caller;
  const current = (await liveTopics(ctx, accountId)).find((topic) => topic.slug === slug);
  if (!current) throw notFound();
  const name = body.name ?? current.name;
  if (name === '' && !current.starter) throw refuse(400, 'contacts.errors.topicName');
  if (name !== '' && (await nameTaken(ctx, accountId, name, slug))) {
    throw refuse(409, 'contacts.errors.topicTaken');
  }
  const about = body.about ?? current.about;
  if (name !== current.name || about !== current.about) {
    const row = await rowOf(ctx, accountId, slug);
    if (row) Object.assign(row, { name, about });
    else
      ctx.em.create(TopicEntity, { accountId, slug, name, about, starter: true, removedAt: null });
    await flushOrConflict(ctx.em, AGAIN);
  }
  return { topic: topicOf({ ...current, name, about }) };
}

/** Remove a topic she added (a starter is never removed). Its answers stay on record, and Undo brings it back. */
export async function dropTopic(ctx: Ctx, caller: Caller, slug: string) {
  const row = await rowOf(ctx, caller.accountId, slug);
  if (STARTER_TOPICS.some((starter) => starter === slug))
    throw refuse(409, 'contacts.errors.topicStarter');
  if (!row || row.removedAt) throw notFound();
  row.removedAt = new Date();
  await flushOrConflict(ctx.em, AGAIN);
  return { topic: topicOf(live(row)) };
}

/** Bring back a topic she just removed, as it was. */
export async function restoreTopic(ctx: Ctx, caller: Caller, slug: string) {
  const row = await rowOf(ctx, caller.accountId, slug);
  if (!row?.removedAt) throw notFound();
  if (await nameTaken(ctx, caller.accountId, row.name))
    throw refuse(409, 'contacts.errors.topicTaken');
  row.removedAt = null;
  await flushOrConflict(ctx.em, AGAIN);
  return { topic: topicOf(live(row)) };
}
