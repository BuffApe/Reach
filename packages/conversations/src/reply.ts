import { uuidv7 } from '@buffcore/db';
import { useAction as askPackage, type Ctx } from '@buffcore/server';
import { z } from 'zod';
import { markSent } from './ai-answers.ts';
import { ItemEntity } from './entity.ts';
import { dueOf, remindIfNoReply } from './reminders.ts';
import { replySubject } from './reply-subject.ts';
import { type Caller, hearingFor, refuse } from './roles.ts';
import { saveNew, threadOf } from './threads.ts';
import { toItem } from './views.ts';

/** What the sending gate says about the one person: send, skip or hold, in plain words. */
const checked = z.object({
  send: z.number(),
  people: z.array(z.object({ text: z.string() })),
});

/** What `channels` answers for a send: the message it kept. */
const sent = z.object({ message: z.object({ id: z.string() }) });

/**
 * Answer a conversation on the line it is on (C-020). The reply passes the one sending gate first,
 * as a one-to-one answer to what the person wrote, and goes through `channels` by key; what went
 * joins the timeline as an item out, and the cost the gate held is settled. A gate that holds or
 * skips it, or a send that failed, sends nothing and says why; a conversation with no person in
 * `contacts`, or with no gate or no `channels` to send through, cannot be answered.
 */
export async function replyTo(
  ctx: Ctx,
  caller: Caller,
  id: string,
  text: string,
  remindAt: string | null,
) {
  const thread = await threadOf(ctx, caller.accountId, id);
  if (!thread.personId) throw refuse(409, 'conversations.errors.noPerson');
  const remindDue = dueOf(remindAt);
  const ref = `conversations-reply-${uuidv7()}`;
  const gate = await askPackage(ctx, 'flows.gate_check', {
    body: {
      message: { ref, channel: 'email', transactional: true, body: text },
      people: [thread.personId],
      hold: true,
    },
  });
  if (!('done' in gate)) throw refuse(409, 'conversations.errors.noGate');
  const decision = checked.parse(gate.done);
  if (decision.send < 1) return { sent: false, why: decision.people[0]?.text ?? null, item: null };
  // It keeps the conversation's subject (C-139): "Re: <subject>", never an empty one.
  const subject = await replySubject(ctx, caller.accountId, thread.id);
  const message = await send(ctx, ref, {
    lineId: thread.lineId,
    to: thread.peer,
    ...(subject ? { subject } : {}),
    body: text,
    personId: thread.personId,
  });
  await settle(ctx, ref, [thread.personId]);
  const item = ctx.em.create(ItemEntity, {
    accountId: caller.accountId,
    threadId: thread.id,
    kind: 'message',
    direction: 'out',
    body: text,
    reference: message.id,
    mail: null,
    authorId: caller.userId,
    subject: null,
    copies: null,
    at: new Date(),
  });
  await saveNew(ctx, [item], 'conversations.errors.again');
  await remindIfNoReply(ctx, caller, [{ threadId: thread.id, itemId: item.id }], remindDue);
  // A reply she sent from the AI's draft: it was hers to send, and she may keep it as an answer (C-022).
  await markSent(ctx, caller.accountId, thread.id, caller.userId);
  return { sent: true, why: null, item: toItem(item, await hearingFor(ctx, caller)) };
}

/**
 * Send through `channels` by key. When it cannot (it is not there, or it throws), the cost the gate
 * held is given back before the refusal goes on.
 */
async function send(ctx: Ctx, ref: string, body: Record<string, string>) {
  try {
    const went = await askPackage(ctx, 'channels.send', { body });
    if ('done' in went) return sent.parse(went.done).message;
  } catch (error) {
    await settle(ctx, ref, []);
    throw error;
  }
  await settle(ctx, ref, []);
  throw refuse(409, 'conversations.errors.noChannel');
}

/** Take what the reply cost for who it went to, or give the whole hold back. */
async function settle(ctx: Ctx, ref: string, people: string[]) {
  await askPackage(ctx, 'flows.gate_settle', { body: { ref, people } });
}
