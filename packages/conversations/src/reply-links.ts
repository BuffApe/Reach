import type { Ctx } from '@buffcore/server';
import type { z } from 'zod';
import { alertMembers } from './alerts.ts';
import { emailOrigin, requireOwn } from './answers.ts';
import type { linkReply, listReplies } from './contract.ts';
import { ItemEntity, type ReplyLink, ReplyLinkEntity } from './entity.ts';
import { namesOf } from './previews.ts';
import { type Caller, membersOf } from './roles.ts';
import { saveNew } from './threads.ts';

/** How many replies one read gives: an update's first hundred, oldest first. */
const LISTED = 100;

/** Replies as they are listed: each with its writer's name when `contacts` has one. */
async function listed(ctx: Ctx, rows: readonly ReplyLink[]) {
  const names = await namesOf(ctx, rows);
  return rows.map((row) => ({
    id: row.id,
    personId: row.personId ?? null,
    name: row.personId ? (names.get(row.personId) ?? null) : null,
    peer: row.peer,
    kind: row.kind,
    words: row.words,
    at: row.at.toISOString(),
    threadId: row.threadId ?? null,
  }));
}

const listedOne = async (ctx: Ctx, row: ReplyLink) =>
  (await listed(ctx, [row]))[0] as Awaited<ReturnType<typeof listed>>[number];

/**
 * Remember what a reply answered (C-023): the email, the update it was a copy of when `flows` says, what the
 * reply was taken as and, for a conversation, which one: the item whose reference is the message's own ID.
 * The same message twice changes nothing.
 */
export async function linkFor(ctx: Ctx, caller: Caller, body: z.infer<typeof linkReply.body>) {
  const { accountId } = caller;
  const seen = await ctx.em.findOne(ReplyLinkEntity, { accountId, messageId: body.messageId });
  if (seen) return { reply: await listedOne(ctx, seen), added: false };
  // Only what is this workspace's own is kept: the message that came in and the email it answers.
  await requireOwn(ctx, body.messageId, 'in');
  await requireOwn(ctx, body.answers, 'out');
  const origin = await emailOrigin(ctx, body.answers);
  const item =
    body.kind === 'conversation'
      ? await ctx.em.findOne(ItemEntity, { accountId, reference: body.messageId })
      : null;
  const row = ctx.em.create(ReplyLinkEntity, {
    accountId,
    messageId: body.messageId,
    answeredId: body.answers,
    peer: body.peer.toLowerCase(),
    updateId: origin?.update?.id ?? null,
    threadId: item?.threadId ?? null,
    personId: body.personId ?? null,
    kind: body.kind,
    words: body.words,
    at: body.at ? new Date(body.at) : new Date(),
  });
  await saveNew(ctx, [row], 'conversations.errors.again');
  if (origin?.betaFeedback && row.threadId) {
    const owners = (await membersOf(ctx, accountId)).filter((one) => one.role === 'owner');
    await alertMembers(
      ctx,
      accountId,
      'milestone',
      owners.map((one) => one.userId),
      {
        link: `/inbox/${row.threadId}`,
      },
    );
  }
  return { reply: await listedOne(ctx, row), added: true };
}

/** An update's replies, oldest first. */
export async function repliesTo(
  ctx: Ctx,
  caller: Caller,
  query: z.infer<typeof listReplies.query>,
) {
  const rows = await ctx.em.find(
    ReplyLinkEntity,
    { accountId: caller.accountId, updateId: query.updateId },
    { orderBy: { at: 'asc', id: 'asc' }, limit: LISTED },
  );
  return { replies: await listed(ctx, rows) };
}
