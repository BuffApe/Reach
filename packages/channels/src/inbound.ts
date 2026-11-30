import { accountMembers, OWNER } from '@buffcore/modules/identity';
import { AppError, type Ctx, useAction } from '@buffcore/server';
import { z } from 'zod';
import { answeredBy, type ReplyHeaders } from './answered.ts';
import type { Line, Message } from './entity.ts';
import type { MailView } from './mail.ts';
import { asksToStop, stopKind, wordsOf } from './stop-words.ts';

/** What a message that came in led to: a conversation, or a stop that was honoured. */
export type Handed = 'opened' | 'stopped' | 'already_stopped' | 'kept';

const found = z.object({ id: z.string().nullable() });
const added = z.object({ person: z.object({ id: z.string() }) });
const standing = z.object({ state: z.enum(['agreed', 'not-agreed', 'stopped', 'unknown']) });
const vouched = z.object({ notSpam: z.boolean() });

/** What a mail that came in brings to a conversation (C-112): how it reads, and whether it is spam. */
export interface Arrival {
  mail: MailView | null;
  /** The provider's verdict. A sender the team vouched for is let in whatever it says. */
  spam: boolean;
}

/**
 * The workspace speaking for itself: its Owner, who holds every action. What arrives has no signed-in
 * member behind it (the provider's key is scoped to `channels` alone), so the packages `channels` asks
 * by key are asked as the workspace's Owner, never as the caller. Null when the workspace has none.
 */
async function asWorkspace(ctx: Ctx, accountId: string): Promise<Ctx | null> {
  const owner = (await accountMembers(ctx.em, accountId)).find(({ role }) => role === OWNER);
  if (!owner) return null;
  return { ...ctx, actor: { kind: 'member', id: owner.userId, accountIds: [accountId] } };
}

/**
 * What another package answered, or undefined when it is not installed (or does not offer the action).
 * `contacts` offers the actions used here together, so once `find` has answered the rest do too.
 */
async function said(ctx: Ctx, key: string, input: Parameters<typeof useAction>[2]) {
  const answer = await useAction(ctx, key, input);
  return 'done' in answer ? answer.done : undefined;
}

/**
 * Whether the team said mail from this address is not spam (C-112): the provider's verdict then counts
 * for nothing. False when `contacts` is not installed (or does not answer).
 */
async function vouchedFor(ctx: Ctx, address: string): Promise<boolean> {
  const answer = await said(ctx, 'contacts.is_not_spam', { query: { email: address } });
  return answer === undefined ? false : vouched.parse(answer).notSpam;
}

const forgotten = z.object({ forgotten: z.boolean().default(false) });

/**
 * Whether this address belongs to someone who was forgotten (C-042): nothing from it is kept, so a
 * forget is not undone by their next mail. False when `contacts` is not installed (or does not answer).
 */
export async function isForgotten(ctx: Ctx, accountId: string, address: string): Promise<boolean> {
  const as = await asWorkspace(ctx, accountId);
  const looked = as && (await said(as, 'contacts.find', { query: { email: address } }));
  return looked === undefined || !looked ? false : forgotten.parse(looked).forgotten;
}

/**
 * The person behind an address, by `contacts`: the one already there, or (unless `make` is false) a new
 * one with their consent unknown. Null when `contacts` is not installed (or does not answer), or there
 * is nobody and none was to be made, so the caller goes on with the address alone.
 */
async function personBehind(ctx: Ctx, address: string, make: boolean): Promise<string | null> {
  const looked = await said(ctx, 'contacts.find', { query: { email: address } });
  if (looked === undefined) return null;
  const known = found.parse(looked).id;
  if (known || !make) return known;
  try {
    const made = await said(ctx, 'contacts.upsert', {
      body: {
        email: address,
        origin: { source: 'signup', detail: ctx.t('channels.inbound.origin') },
      },
    });
    return added.parse(made).person.id;
  } catch (error) {
    // An address contacts will not take (not a valid email) leaves the conversation on the address alone.
    if (error instanceof AppError && error.status === 400) return null;
    throw error;
  }
}

/** What the person last said about email: agreed, said no, asked us to stop, or nothing. */
async function standingOf(ctx: Ctx, personId: string) {
  const asked = await said(ctx, 'contacts.can_send', { query: { id: personId, channel: 'email' } });
  return standing.parse(asked).state;
}

/**
 * Say to `conversations` what a message answered (C-023): the email, and what the reply was taken as. A
 * message that answers none of ours, or no `conversations` to tell, remembers nothing.
 */
async function remember(
  ctx: Ctx,
  row: Message,
  answered: Message | null,
  kind: 'unsubscribe' | 'stop' | 'conversation',
) {
  if (!answered) return;
  await said(ctx, 'conversations.link_reply', {
    body: {
      messageId: row.id,
      answers: answered.id,
      peer: row.peer,
      ...(row.personId ? { personId: row.personId } : {}),
      kind,
      words: wordsOf(row.subject, row.body),
      at: row.createdAt.toISOString(),
    },
  });
}

/** The message as a conversation shows it: its subject above its words. */
const textOf = (row: Message) => (row.subject ? `${row.subject}\n\n${row.body}` : row.body);

/**
 * Hand a message that arrived on a line to the packages that make it a conversation (C-074). A reply that
 * is only "stop" or "unsubscribe" is honoured at once through `contacts` and opens nothing; the caller
 * then tells the person. Every other message, a bounce or an out-of-office too, goes to
 * `conversations.open` with the person `contacts` found (or made, with consent unknown). Someone who
 * asked not to be contacted on email is kept and flagged. Each package is optional: without `contacts`
 * the conversation is on the address alone, and without `conversations` the message is kept here.
 * `row.personId` is set when a person was found, for the caller to save.
 */
export async function handOff(
  ctx: Ctx,
  accountId: string,
  line: Line,
  row: Message,
  arrival: Arrival = { mail: null, spam: false },
  headers: ReplyHeaders = { references: [] },
): Promise<Handed> {
  const as = await asWorkspace(ctx, accountId);
  if (!as) return 'kept';
  // Mail the provider calls spam makes nobody a contact and asks nothing of them: it waits in Spam.
  const spam = arrival.spam && !(await vouchedFor(as, row.peer));
  const personId = await personBehind(as, row.peer, !spam);
  if (personId) row.personId = personId;
  const before = personId ? await standingOf(as, personId) : 'unknown';
  const answered = await answeredBy(ctx, accountId, line, row, headers);
  if (!spam && personId && asksToStop(row.subject, row.body)) {
    if (before !== 'stopped') {
      await said(as, 'contacts.record_consent', {
        params: { id: personId },
        body: {
          channel: 'email',
          state: 'stopped',
          source: 'reply',
          evidence: `message ${row.id}`,
        },
      });
    }
    // A stop opens no conversation, but it still remembers what it answered.
    await remember(as, row, answered, stopKind(row.subject, row.body));
    return before === 'stopped' ? 'already_stopped' : 'stopped';
  }
  const opened = await said(as, 'conversations.open', {
    body: {
      lineId: line.id,
      peer: row.peer,
      ...(personId ? { personId } : {}),
      kind: 'message',
      direction: 'in',
      body: textOf(row).slice(0, 100_000),
      // The message's own ID: handing it over twice adds nothing.
      reference: row.id,
      at: row.createdAt.toISOString(),
      noContact: before === 'stopped' || before === 'not-agreed',
      ...(arrival.mail ? { mail: arrival.mail } : {}),
      ...(spam ? { spam: true } : {}),
    },
  });
  if (opened === undefined) return 'kept';
  await remember(as, row, answered, 'conversation');
  return 'opened';
}
