import { uuidv7 } from '@buffcore/db';
import { type Ctx, enqueue, type JobDef } from '@buffcore/server';
import { z } from 'zod';
import { AI_JOB } from './ai-vocabulary.ts';
import { alertMembers } from './alerts.ts';
import { ItemEntity, ThreadEntity } from './entity.ts';
import { type Reminder, ReminderEntity } from './reminder-entity.ts';
import { type Caller, refuse } from './roles.ts';
import { saveNew, threadOf } from './threads.ts';
import { REMINDER_JOB } from './vocabulary.ts';

/** What a reminder still waits on: its time, or a reply. */
const LIVE = ['waiting', 'back'] as const;

/** An email she sent, in the conversation it went to: what a reminder watches. */
export interface Watched {
  threadId: string;
  itemId: string;
}

/** The moment a reminder is asked for, or none; a time that has already come is refused before anything is sent. */
export function dueOf(at: string | null): Date | null {
  if (!at) return null;
  const due = new Date(at);
  if (due.getTime() <= Date.now()) throw refuse(400, 'conversations.errors.remindPast');
  return due;
}

/**
 * "Remind me if no reply" (C-116): watch the emails she just sent, one row for each conversation, and
 * queue the worker for the time she chose. Nothing is ever sent to anyone.
 */
export async function remindIfNoReply(
  ctx: Ctx,
  caller: Caller,
  watched: readonly Watched[],
  due: Date | null,
) {
  if (!due) return;
  // One ID names the send, so every conversation it went to shares it.
  const groupId = uuidv7();
  const rows = watched.map((one) =>
    ctx.em.create(ReminderEntity, {
      accountId: caller.accountId,
      threadId: one.threadId,
      memberId: caller.userId,
      itemId: one.itemId,
      groupId,
      dueAt: due,
      status: 'waiting',
      doneAt: null,
    }),
  );
  await saveNew(ctx, rows, 'conversations.errors.again');
  await enqueue(
    ctx,
    REMINDER_JOB,
    { group: groupId },
    { key: groupId, delay: due.getTime() - Date.now() },
  );
}

/** Close every row of the sends these rows belong to, with `status`. */
async function closeGroups(
  ctx: Ctx,
  accountId: string,
  found: readonly Reminder[],
  to: Reminder['status'],
) {
  if (found.length === 0) return false;
  const rows = await ctx.em.find(ReminderEntity, {
    accountId,
    groupId: { $in: [...new Set(found.map((row) => row.groupId))] },
    status: { $in: [...LIVE] },
  });
  const now = new Date();
  for (const row of rows) Object.assign(row, { status: to, doneAt: now });
  await ctx.em.flush();
  return true;
}

/**
 * Something came in on a conversation: a reply before the time cancels the reminders that watched
 * it, quietly, and those of the same send. One that already came back stops saying "no reply".
 */
export async function answerReminders(ctx: Ctx, accountId: string, threadId: string) {
  const found = await ctx.em.find(ReminderEntity, {
    accountId,
    threadId,
    status: { $in: [...LIVE] },
  });
  await closeGroups(ctx, accountId, found, 'answered');
}

/** End the caller's own reminders on a conversation, and those of the same send: "Cancel reminder". */
export async function cancelReminder(ctx: Ctx, caller: Caller, threadId: string) {
  await threadOf(ctx, caller.accountId, threadId);
  const found = await ctx.em.find(ReminderEntity, {
    accountId: caller.accountId,
    threadId,
    memberId: caller.userId,
    status: { $in: [...LIVE] },
  });
  return { cancelled: await closeGroups(ctx, caller.accountId, found, 'cancelled') };
}

/**
 * Since when no one answered, for each of these conversations: the day she sent the email a reminder
 * of the caller's brought back. None where no reminder is back.
 */
export async function sinceOf(ctx: Ctx, caller: Caller, threadIds: readonly string[]) {
  const since = new Map<string, Date>();
  if (threadIds.length === 0) return since;
  const back = await ctx.em.find(ReminderEntity, {
    accountId: caller.accountId,
    memberId: caller.userId,
    threadId: { $in: [...threadIds] },
    status: 'back',
  });
  const items = await ctx.em.find(
    ItemEntity,
    { id: { $in: back.map((row) => row.itemId) } },
    { orderBy: { at: 'asc' } },
  );
  const threadOfItem = new Map(back.map((row) => [row.itemId, row.threadId]));
  // The newest email wins when two reminders came back on one conversation.
  for (const item of items) since.set(threadOfItem.get(item.id) as string, item.at);
  return since;
}

/**
 * The time came, and nobody replied (a reply ends the reminder as it comes in): each conversation of
 * the send is back, open and awake, in the writer's For me, and their phone buzzes with a push that
 * says only that a reminder came due.
 */
export async function bringBack(ctx: Ctx, groupId: string) {
  const rows = await ctx.em.find(ReminderEntity, { groupId, status: 'waiting' });
  const first = rows[0];
  if (!first) return;
  const now = new Date();
  for (const row of rows) Object.assign(row, { status: 'back', doneAt: now });
  const threads = await ctx.em.find(ThreadEntity, { id: { $in: rows.map((row) => row.threadId) } });
  for (const thread of threads) Object.assign(thread, { status: 'open', snoozedUntil: null });
  await ctx.em.flush();
  await alertMembers(ctx, first.accountId, 'reminder', [first.memberId], {
    link: `/inbox/${first.threadId}`,
  });
  // The AI writes the nudge (C-022): a draft on Suggest, for her to send, never sent by itself.
  await enqueue(
    ctx,
    AI_JOB,
    { itemId: first.itemId, followUp: true },
    { key: `${AI_JOB}:follow:${first.itemId}` },
  );
}

/** The worker's job: it runs at the time she chose, once for each send. */
export const reminderJob: JobDef = {
  name: REMINDER_JOB,
  run: async (given, ctx) => bringBack(ctx, z.object({ group: z.string() }).parse(given).group),
};
