import { type Ctx, flushOrConflict, notFound, pageOf } from '@buffcore/server';
import type { z } from 'zod';
import { answersOf } from './answers.ts';
import { workspaceBrief } from './brief-facts.ts';
import type { list, open, updateThread } from './contract.ts';
import { HolderEntity, ItemEntity, NoteEntity, ThreadEntity } from './entity.ts';
import { lineInfoOf } from './lines.ts';
import { answerReminders } from './reminders.ts';
import { repliedLately } from './replied.ts';
import { type Caller, hearingFor, mayChange, refuse } from './roles.ts';
import { noteAsItem, summarize, summaryOf, toItem } from './views.ts';

/** A conversation of this workspace, or not found. */
export async function threadOf(ctx: Ctx, accountId: string, id: string) {
  const row = await ctx.em.findOne(ThreadEntity, { id, accountId });
  if (!row) throw notFound();
  return row;
}

/**
 * Save what was just added; a clash with the unique index (two arrivals at once) is answered "try
 * again", and the rows that did not get in are not kept queued, or every later save in the request
 * would be refused with them.
 */
export async function saveNew(ctx: Ctx, rows: readonly object[], messageKey: string) {
  try {
    await flushOrConflict(ctx.em, messageKey);
  } catch (error) {
    const unit = ctx.em.getUnitOfWork();
    for (const row of rows) {
      unit.getPersistStack().delete(row);
      unit.unsetIdentity(row);
    }
    throw error;
  }
}

const AGAIN = 'conversations.errors.again';

/** The conversation on this line with this address: the one already there, or a new one. */
export async function findOrStart(
  ctx: Ctx,
  accountId: string,
  body: z.infer<typeof open.body>,
  /** A forward started it (C-111): the conversation whose mail it sent on. */
  forwardedFrom: string | null = null,
) {
  const peer = body.peer.toLowerCase();
  const found = await ctx.em.findOne(ThreadEntity, { accountId, lineId: body.lineId, peer });
  if (found) {
    // A person we did not know before is now known; what came in reopens it and wakes it.
    if (body.personId && !found.personId) found.personId = body.personId;
    if (body.direction === 'in') {
      found.status = 'open';
      found.snoozedUntil = null;
      if (body.noContact !== undefined) found.noContact = body.noContact;
    }
    return { thread: found, started: false };
  }
  const thread = ctx.em.create(ThreadEntity, {
    accountId,
    lineId: body.lineId,
    peer,
    personId: body.personId ?? null,
    status: 'open',
    snoozedUntil: null,
    noContact: body.direction === 'in' && body.noContact === true,
    // Spam starts a conversation in Spam; it never moves one that is already in the inbox (C-112).
    spam: body.direction === 'in' && body.spam === true,
    showImages: false,
    forwardedFrom,
    createdAt: new Date(),
  });
  return { thread, started: true };
}

/**
 * Start a conversation from a message, a call or a voicemail, or add it to the one on that line with
 * that address. The channel's own reference makes it safe to ask twice: the second time adds nothing.
 */
export async function openFrom(ctx: Ctx, caller: Caller, body: z.infer<typeof open.body>) {
  const { accountId } = caller;
  // A conversation is on one of this workspace's lines, never another's. With no `channels` to say
  // which lines these are, there is nothing to check it against.
  const lines = await lineInfoOf(ctx);
  const line = lines?.get(body.lineId);
  if (lines && !line) throw notFound();
  const hears = await hearingFor(ctx, caller);
  const seen = body.reference
    ? await ctx.em.findOne(ItemEntity, { accountId, reference: body.reference })
    : null;
  if (seen) {
    const thread = await threadOf(ctx, accountId, seen.threadId);
    return {
      thread: await summaryOf(ctx, caller, thread),
      item: toItem(seen, hears),
      added: false,
    };
  }
  const { thread, started } = await findOrStart(ctx, accountId, body);
  // The thread's ID exists before it is saved, so the item can name it in the same save.
  const item = ctx.em.create(ItemEntity, {
    accountId,
    threadId: thread.id,
    kind: body.kind,
    direction: body.direction,
    body: body.body,
    reference: body.reference ?? null,
    mail: body.mail ?? null,
    authorId: null,
    subject: null,
    copies: null,
    at: body.at ? new Date(body.at) : new Date(),
  });
  // Mail to someone's own address is theirs from the start (C-021): they hold it, nobody else may.
  const holder =
    started && line?.personalOwner
      ? [
          ctx.em.create(HolderEntity, {
            accountId,
            threadId: thread.id,
            memberId: line.personalOwner,
            since: new Date(),
          }),
        ]
      : [];
  await saveNew(ctx, started ? [thread, item, ...holder] : [item], AGAIN);
  // Anything from them answers the emails a reminder was watching, quietly (C-116).
  if (body.direction === 'in') await answerReminders(ctx, accountId, thread.id);
  return { thread: await summaryOf(ctx, caller, thread), item: toItem(item, hears), added: true };
}

const AWAKE = `t.status = 'open' and (t.snoozed_until is null or t.snoozed_until <= now())`;

/**
 * What each view holds: mine is open, not snoozed and held by the caller, named in a teammate's
 * note (C-114), the caller's reminder that came back with no reply (C-116), or an open AI suggestion;
 * unassigned the same,
 * held by nobody; open the same, held by anyone; snoozed is open and asleep; done is finished; all
 * is every one.
 */
const VIEW_WHERE = {
  mine: `and ${AWAKE} and (h.member_id = ?
    or exists (select 1 from conversations_note n
                where n.thread_id = t.id and n.author_id <> ? and n.mentions @> ?::jsonb)
    or exists (select 1 from conversations_reminder r
                where r.thread_id = t.id and r.member_id = ? and r.status = 'back')
    or (h.id is null and exists (select 1 from conversations_ai_suggestion s
                                  where s.thread_id = t.id and s.member_id = ? and s.answer = 'open')))`,
  unassigned: `and ${AWAKE} and h.id is null`,
  open: `and ${AWAKE}`,
  snoozed: `and t.status = 'open' and t.snoozed_until > now()`,
  done: `and t.status = 'done'`,
  all: '',
  spam: '',
} as const;

/** Spam holds what the provider filed as spam and every other view holds none of it (C-112). */
const spamOf = (view: z.infer<typeof list.query>['view']) =>
  view === 'spam' ? 'and t.spam' : 'and not t.spam';

/** A page of conversations in one view (of one line when asked), newest first. */
export async function pageOfThreads(ctx: Ctx, caller: Caller, query: z.infer<typeof list.query>) {
  const params: unknown[] = [caller.accountId];
  if (query.cursor) params.push(query.cursor);
  if (query.view === 'mine') {
    params.push(
      caller.userId,
      caller.userId,
      JSON.stringify([caller.userId]),
      caller.userId,
      caller.userId,
    );
  }
  if (query.lineId) params.push(query.lineId);
  params.push(query.limit + 1);
  const found = await ctx.em.execute<{ id: string }[]>(
    `select t.id from conversations_thread t
       left join conversations_holder h on h.thread_id = t.id
      where t.account_id = ? ${query.cursor ? 'and t.id < ?' : ''} ${spamOf(query.view)}
        ${VIEW_WHERE[query.view]}
        ${query.lineId ? 'and t.line_id = ?' : ''}
      order by t.id desc limit ?`,
    params,
  );
  const rows = found.length
    ? await ctx.em.find(ThreadEntity, { id: { $in: found.map((row) => row.id) } })
    : [];
  const byId = new Map(rows.map((row) => [row.id, row]));
  const ordered = found.flatMap(({ id }) => byId.get(id) ?? []);
  const summary = pageOf(await summarize(ctx, caller, ordered, !!query.briefFrom), query.limit);
  return query.briefFrom && query.view === 'open' && !query.cursor && !query.lineId
    ? { ...summary, brief: await workspaceBrief(ctx, caller.accountId, query.briefFrom) }
    : summary;
}

/** How much of a conversation one read gives: far more than anyone reads in one go. */
const TIMELINE_LIMIT = 500;

/** One conversation with its timeline, oldest first: items and private notes together. */
export async function threadWithItems(ctx: Ctx, caller: Caller, id: string) {
  const thread = await threadOf(ctx, caller.accountId, id);
  const hears = await hearingFor(ctx, caller);
  const [items, notes] = await Promise.all([
    ctx.em.find(ItemEntity, { threadId: id }, { orderBy: { id: 'desc' }, limit: TIMELINE_LIMIT }),
    ctx.em.find(NoteEntity, { threadId: id }, { orderBy: { id: 'desc' }, limit: TIMELINE_LIMIT }),
  ]);
  const timeline = [...items.map((row) => toItem(row, hears)), ...notes.map(noteAsItem)].sort(
    (a, b) => a.at.localeCompare(b.at) || a.id.localeCompare(b.id),
  );
  return {
    thread: await summaryOf(ctx, caller, thread),
    items: timeline,
    answers: await answersOf(ctx, caller.accountId, id),
    replied: repliedLately(timeline, caller),
  };
}

/** Finish, reopen or snooze a conversation: its holder or the owner. Only the fields sent change. */
export async function changeThread(
  ctx: Ctx,
  caller: Caller,
  id: string,
  body: z.infer<typeof updateThread.body>,
) {
  if (body.status === undefined && body.snoozedUntil === undefined) {
    throw refuse(400, 'conversations.errors.nothingToChange');
  }
  const thread = await threadOf(ctx, caller.accountId, id);
  const holder = await ctx.em.findOne(HolderEntity, { threadId: id });
  if (!mayChange(caller, holder?.memberId ?? null)) {
    throw refuse(403, 'conversations.errors.notYours');
  }
  const until = body.snoozedUntil ? new Date(body.snoozedUntil) : null;
  if (until && until.getTime() <= Date.now()) throw refuse(400, 'conversations.errors.snoozePast');
  if (body.snoozedUntil !== undefined) thread.snoozedUntil = until;
  if (body.status !== undefined) thread.status = body.status;
  await ctx.em.flush();
  return summaryOf(ctx, caller, thread);
}
