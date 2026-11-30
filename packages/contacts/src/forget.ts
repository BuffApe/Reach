import { randomUUID } from 'node:crypto';
import { signedInWithin, signInAgain } from '@buffcore/modules/identity';
import {
  getRequest,
  listRequests,
  onDeleteSubject,
  privacySettings,
  RECENT_SIGN_IN_MINUTES,
} from '@buffcore/modules/privacy';
import { type Ctx, enqueue, flushOrConflict, type JobDef } from '@buffcore/server';
import { z } from 'zod';
import { recordsOf, SUBJECT } from './forget-delete.ts';
import { ForgetEntity } from './forget-entity.ts';
import { resolve } from './people.ts';
import { type Caller, refuse } from './roles.ts';
import { AGAIN, FORGET_JOB } from './vocabulary.ts';

const DAY_MS = 86_400_000;

/** What each package says it removed, summed by part: the proof's counts, with no name. */
export type Removed = Record<string, number>;

const sum = (answers: readonly unknown[]): Removed => {
  const total: Removed = {};
  for (const answer of answers) {
    const removed = (answer as { removed?: Record<string, unknown> } | null)?.removed ?? {};
    for (const [part, n] of Object.entries(removed)) {
      if (typeof n === 'number') total[part] = (total[part] ?? 0) + n;
    }
  }
  return total;
};

/**
 * Ask every package, through BuffCore's `onDeleteSubject`, to erase what it holds of this person:
 * once for each record that is them (a record merged into theirs is theirs too).
 */
async function eraseAll(ctx: Ctx, accountId: string, id: string) {
  const anonymousId = randomUUID();
  const answers: unknown[] = [];
  for (const record of await recordsOf(ctx, accountId, id)) {
    answers.push(
      ...(await onDeleteSubject.call(ctx.app, ctx, {
        type: SUBJECT,
        id: record,
        accountId,
        anonymousId,
      })),
    );
  }
  return answers;
}

/** Ends a dry run: what a forget would take is read, then every change is rolled back. */
class DryRun extends Error {}

/**
 * What a forget of this person would remove, part by part, as each package that holds a piece of
 * them says so through `onDeleteSubject`: the same answers the real run gives, in a transaction
 * that is rolled back, so what the screen counts is what the run erases.
 */
export async function holdsOf(ctx: Ctx, accountId: string, id: string): Promise<Removed> {
  let answers: unknown[] = [];
  try {
    await ctx.em.fork().transactional(async (tx) => {
      answers = await eraseAll({ ...ctx, em: tx }, accountId, id);
      throw new DryRun();
    });
  } catch (error) {
    if (!(error instanceof DryRun)) throw error;
  }
  return sum(answers);
}

/** The copies of the workspace that are ready now, from BuffCore's own list of requests. */
async function readyCopyIds(ctx: Ctx, accountId: string) {
  const ids: string[] = [];
  let cursor: string | undefined;
  do {
    const page = await listRequests(ctx, accountId, { cursor, limit: 50 });
    for (const request of page.items) {
      if (request.type === 'export' && request.status === 'ready') ids.push(request.id);
    }
    cursor = page.nextCursor ?? undefined;
  } while (cursor);
  return ids;
}

/** How many copies of the workspace are ready now: each holds everyone, so each ends when a forget runs. */
export const readyCopies = async (ctx: Ctx, accountId: string) =>
  (await readyCopyIds(ctx, accountId)).length;

/** Forgetting needs a sign-in in the last minutes BuffCore asks for a copy with. */
export function requireRecentSignIn(ctx: Ctx) {
  if (!signedInWithin(ctx, RECENT_SIGN_IN_MINUTES)) throw signInAgain;
}

/** The person's forget that is waiting out its hold, if any. */
export const holdOf = (ctx: Ctx, accountId: string, contactId: string) =>
  ctx.em.findOne(ForgetEntity, { accountId, contactId, status: { $in: ['waiting', 'failed'] } });

/**
 * Ask to forget one person. They leave People and every send at once (`forgetAt`); it runs after
 * BuffCore's hold days unless kept. Asking again while one waits answers that one.
 */
export async function askForget(ctx: Ctx, caller: Caller, id: string) {
  requireRecentSignIn(ctx);
  const person = await resolve(ctx, caller.accountId, id);
  const pending = await holdOf(ctx, caller.accountId, person.id);
  if (pending) return pending;
  const now = new Date();
  const holdMs = privacySettings(ctx.app).holdDays * DAY_MS;
  const row = ctx.em.create(ForgetEntity, {
    accountId: caller.accountId,
    contactId: person.id,
    askedBy: caller.userId,
    askedAt: now,
    holdUntil: new Date(now.getTime() + holdMs),
    status: 'waiting',
    endedAt: null,
    removed: null,
    copies: 0,
  });
  person.forgetAt = now;
  await flushOrConflict(ctx.em, AGAIN);
  await enqueue(ctx, FORGET_JOB, { id: row.id }, { key: row.id, delay: holdMs });
  return row;
}

/** Keep someone during the hold: they are in People again, and nothing is erased. */
export async function keepPerson(ctx: Ctx, caller: Caller, id: string) {
  const person = await resolve(ctx, caller.accountId, id);
  const pending = await ctx.em.findOne(ForgetEntity, {
    accountId: caller.accountId,
    contactId: person.id,
    status: 'waiting',
    holdUntil: { $gt: new Date() },
  });
  if (!pending) throw refuse(409, 'contacts.errors.notWaiting');
  pending.status = 'cancelled';
  pending.endedAt = new Date();
  person.forgetAt = null;
  await flushOrConflict(ctx.em, AGAIN);
  return pending;
}

/**
 * End every copy still ready: each holds the person, and one asked after the forget holds them too.
 * Its days are over that day, and the proof counts it. A file already downloaded is out of reach.
 * BuffCore 0.8.32 has no way to end a ready copy (waiting on it: see the change's Left), so the
 * request BuffCore's `getRequest` hands back is marked expired here, in the forget's transaction.
 */
async function endCopies(ctx: Ctx, accountId: string, at: Date) {
  const ids = await readyCopyIds(ctx, accountId);
  for (const id of ids) {
    const copy = await getRequest(ctx, id);
    copy.status = 'expired';
    copy.endedAt = at;
  }
  await ctx.em.flush();
  return ids.length;
}

/**
 * Run a forget once its hold is over, in one transaction: every package erases what it holds of the
 * person, the copies end, and the request keeps the counts and no name. A failing package erases
 * nothing: the forget is marked failed and the job tries again. A second run finds it done.
 */
export async function runForget(ctx: Ctx, id: string) {
  try {
    await ctx.em.fork().transactional(async (tx) => {
      const run = { ...ctx, em: tx };
      const [row] = await tx.execute<{ account_id: string; contact_id: string | null }[]>(
        `select account_id, contact_id from contacts_forget
          where id = ? and status in ('waiting', 'failed') and hold_until <= ? for update`,
        [id, new Date()],
      );
      if (!row?.contact_id) return;
      const now = new Date();
      const answers = await eraseAll(run, row.account_id, row.contact_id);
      const copies = await endCopies(run, row.account_id, now);
      await tx.nativeUpdate(
        ForgetEntity,
        { id },
        { status: 'done', endedAt: now, contactId: null, removed: sum(answers), copies },
      );
    });
  } catch (error) {
    await ctx.em.nativeUpdate(
      ForgetEntity,
      { id, status: { $in: ['waiting', 'failed'] } },
      { status: 'failed' },
    );
    throw error;
  }
}

const payload = z.object({ id: z.string() });

/** The forget's job, declared once: it runs when the hold's days are over. */
export const forgetJob: JobDef = {
  name: FORGET_JOB,
  run: async (given, ctx) => runForget(ctx, payload.parse(given).id),
};
