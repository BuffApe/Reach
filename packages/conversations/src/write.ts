import { uuidv7 } from '@buffcore/db';
import { useAction as askPackage, type Ctx, notFound } from '@buffcore/server';
import { z } from 'zod';
import type { write } from './draft-contract.ts';
import { draftOf } from './drafts.ts';
import { HolderEntity, ItemEntity, ThreadEntity } from './entity.ts';
import { lineInfoOf } from './lines.ts';
import type { Mail } from './mail-contract.ts';
import { dueOf, remindIfNoReply, type Watched } from './reminders.ts';
import { type Caller, refuse } from './roles.ts';
import { findOrStart, saveNew } from './threads.ts';
import { FILE_LIMIT } from './vocabulary.ts';
import { answered, isAddress, personOfAddress } from './write-people.ts';

type Body = z.infer<typeof write.body>;

/** What the sending gate says about each person: send, skip or hold, and the reason of each check. */
const checked = z.object({
  people: z.array(
    z.object({
      person: z.string(),
      result: z.string(),
      text: z.string(),
      checks: z.array(z.object({ check: z.string(), reason: z.string() })),
    }),
  ),
});
type Verdict = z.infer<typeof checked>['people'][number];
const sentMessage = z.object({ message: z.object({ id: z.string() }) });

/** The gate's reason for an email that goes to someone who asked to stop: one-to-one mail still may, so she decides. */
const STOPPED = 'consentTransactionalAfterStop';

/** Someone an email goes to, once: where (To, Cc or Bcc) and who they are in `contacts`. */
interface Going {
  address: string;
  field: 'to' | 'cc' | 'bcc';
  personId: string;
}

/** What kind of file a name says it is, as a mail shows it. */
const FILE_KINDS: Record<string, NonNullable<Mail['files']>[number]['kind']> = {
  pdf: 'pdf',
  png: 'image',
  jpg: 'image',
  jpeg: 'image',
  gif: 'image',
  webp: 'image',
  heic: 'image',
  xls: 'sheet',
  xlsx: 'sheet',
  csv: 'sheet',
  numbers: 'sheet',
  mp4: 'video',
  mov: 'video',
  webm: 'video',
};
const kindOf = (name: string) => FILE_KINDS[name.toLowerCase().split('.').pop() ?? ''] ?? 'file';

/** The people it goes to, each once (To before Cc before Bcc), with who each is: a new address becomes a person. */
async function goingTo(ctx: Ctx, body: Body): Promise<Going[]> {
  const origin = ctx.t('conversations.write.origin');
  const seen = new Set<string>();
  const going: Going[] = [];
  for (const field of ['to', 'cc', 'bcc'] as const) {
    for (const one of body[field]) {
      const address = one.address.trim().toLowerCase();
      if (!isAddress(address)) throw refuse(400, 'conversations.errors.address');
      if (seen.has(address)) continue;
      seen.add(address);
      going.push({ address, field, personId: await personOfAddress(ctx, address, origin) });
    }
  }
  return going;
}

/** Take what the email cost for who it went to, or give the whole hold back. */
const settle = (ctx: Ctx, ref: string, people: string[]) =>
  askPackage(ctx, 'flows.gate_settle', { body: { ref, people } });

/** One-to-one mail, as the gate checks it: a transactional email, so no marketing consent, quiet hours or unsubscribe line. */
async function askGate(ctx: Ctx, body: Body, ref: string, going: readonly Going[]) {
  const gate = await askPackage(ctx, 'flows.gate_check', {
    body: {
      message: {
        ref,
        channel: 'email',
        transactional: true,
        subject: body.subject,
        body: body.body,
      },
      people: [...new Set(going.map((one) => one.personId))],
      hold: true,
    },
  });
  const verdicts = checked.parse(answered(gate, 'conversations.errors.noGate')).people;
  const byPerson = new Map(verdicts.map((row) => [row.person, row]));
  const none: Verdict = { person: '', result: 'hold', text: '', checks: [] };
  return (one: Going) => byPerson.get(one.personId) ?? none;
}

/** Each person gets their own copy through `channels`; the first send that fails stops the rest. */
async function sendCopies(ctx: Ctx, body: Body, goes: readonly Going[]) {
  const copies = goes.filter((one) => one.field === 'cc').map((one) => one.address);
  const went: { one: Going; messageId: string }[] = [];
  let failed: unknown;
  for (const one of goes) {
    try {
      const sent = await askPackage(ctx, 'channels.send', {
        body: {
          lineId: body.lineId,
          to: one.address,
          subject: body.subject,
          body: body.body,
          personId: one.personId,
          ...(copies.length ? { cc: copies } : {}),
        },
      });
      const id = sentMessage.parse(answered(sent, 'conversations.errors.noChannel')).message.id;
      went.push({ one, messageId: id });
    } catch (error) {
      failed = error;
      break;
    }
  }
  return { went, copies, failed };
}

/**
 * Send one email a member wrote (C-111): to the people in To, Cc and Bcc, from one of the workspace's
 * lines. It is one-to-one mail, so the gate skips marketing consent, quiet hours and the unsubscribe
 * line, and still counts the cost; a person who asked to stop email is said back first and nothing
 * goes until she says to go on. Each person gets their own copy through `channels` (the provider's
 * mail has no Cc header yet); each person in To gets the conversation on that line, started if it was
 * not there, which shows the mail and who sent it. A send that failed stops the rest, and what
 * already went is kept and paid for.
 */
export async function writeMail(ctx: Ctx, caller: Caller, body: Body) {
  const { accountId } = caller;
  const lines = await lineInfoOf(ctx);
  if (!lines) throw refuse(409, 'conversations.errors.noChannel');
  const line = lines.get(body.lineId);
  if (!line) throw notFound();
  for (const own of [body.threadId, body.forwardOf]) {
    if (own && !(await ctx.em.findOne(ThreadEntity, { id: own, accountId }))) throw notFound();
  }
  if (body.to.length === 0) throw refuse(400, 'conversations.errors.noRecipient');
  if (body.body.trim() === '') throw refuse(400, 'conversations.errors.noWords');
  if (body.files.reduce((sum, file) => sum + file.bytes, 0) > FILE_LIMIT) {
    throw refuse(400, 'conversations.errors.filesTooBig');
  }
  const remindDue = dueOf(body.remindAt);
  const going = await goingTo(ctx, body);
  const ref = `conversations-write-${uuidv7()}`;
  // A forward carries the mail it sends on, under a line that says so.
  const quoted = await forwardedText(ctx, accountId, body.forwardOf);
  const sending = quoted
    ? { ...body, body: `${body.body}\n\n${ctx.t('conversations.write.forwarded')}\n${quoted}` }
    : body;
  const verdict = await askGate(ctx, sending, ref, going);
  const stopped = going.filter((one) =>
    verdict(one).checks.some((step) => step.check === 'consent' && step.reason === STOPPED),
  );
  const goes = going.filter((one) => verdict(one).result === 'send');
  const left = going
    .filter((one) => verdict(one).result !== 'send')
    .map((one) => ({ address: one.address, text: verdict(one).text }));
  const asking = stopped.length > 0 && !body.stopOk;
  if (asking || !goes.some((one) => one.field === 'to')) {
    await settle(ctx, ref, []);
    return {
      sent: false,
      why: asking ? null : (left[0]?.text ?? null),
      asking: asking ? stopped.map((one) => one.address) : [],
      left: asking ? [] : left,
      threadIds: [],
    };
  }
  const { went, copies, failed } = await sendCopies(ctx, sending, goes);
  const { threadIds, watched } = await keepWhatWent(
    ctx,
    caller,
    body,
    quoted,
    line.personalOwner,
    went,
    copies,
  );
  await remindIfNoReply(ctx, caller, watched, remindDue);
  await settle(ctx, ref, [...new Set(went.map(({ one }) => one.personId))]);
  if (failed) throw failed;
  return { sent: true, why: null, asking: [], left, threadIds };
}

/** The words of the newest email on the conversation a forward sends on, or none when it is no forward. */
async function forwardedText(ctx: Ctx, accountId: string, id: string | null) {
  if (!id) return null;
  const [newest] = await ctx.em.find(
    ItemEntity,
    { accountId, threadId: id, kind: 'message' },
    { orderBy: { id: 'desc' }, limit: 1 },
  );
  return newest ? newest.body.slice(0, 20_000) : null;
}

/** How a mail with files, or a forward, reads in the thread: the files by name, kind and size. */
const mailOf = (body: Body, quoted: string | null): Mail | null =>
  body.files.length || body.forwardOf
    ? {
        blocks: [],
        ...(body.forwardOf ? { forwarded: true } : {}),
        ...(quoted ? { quoted } : {}),
        ...(body.files.length
          ? {
              files: body.files.map((file, index) => ({
                id: `f${index + 1}`,
                name: file.name.slice(0, 200),
                kind: kindOf(file.name),
                bytes: file.bytes,
              })),
            }
          : {}),
      }
    : null;

/**
 * Put what went on the conversations of the people in To, and take the draft it was made from away
 * (it is sent). A conversation a forward starts says which one it sent on.
 */
async function keepWhatWent(
  ctx: Ctx,
  caller: Caller,
  body: Body,
  quoted: string | null,
  personalOwner: string | null,
  went: readonly { one: Going; messageId: string }[],
  copies: readonly string[],
) {
  const { accountId, userId } = caller;
  const mail = mailOf(body, quoted);
  const rows: object[] = [];
  const threadIds: string[] = [];
  // What a reminder watches: the email, in each conversation it went to.
  const watched: Watched[] = [];
  for (const { one, messageId } of went.filter(({ one }) => one.field === 'to')) {
    const { thread, started } = await findOrStart(
      ctx,
      accountId,
      {
        lineId: body.lineId,
        peer: one.address,
        personId: one.personId,
        kind: 'message',
        direction: 'out',
        body: '',
      },
      body.forwardOf,
    );
    thread.personId ??= one.personId;
    threadIds.push(thread.id);
    const item = ctx.em.create(ItemEntity, {
      accountId,
      threadId: thread.id,
      kind: 'message',
      direction: 'out',
      body: body.body,
      reference: messageId,
      mail,
      authorId: userId,
      subject: body.subject || null,
      copies: copies.length ? [...copies] : null,
      at: new Date(),
    });
    rows.push(item);
    watched.push({ threadId: thread.id, itemId: item.id });
    // A conversation she starts is hers; on someone's own address it is theirs (C-021).
    if (started) {
      const memberId = personalOwner ?? userId;
      const since = new Date();
      rows.push(
        thread,
        ctx.em.create(HolderEntity, { accountId, threadId: thread.id, memberId, since }),
      );
    }
  }
  // The draft is the member's until something of it went.
  const draft =
    body.draftId && went.length > 0 ? await draftOf(ctx, accountId, body.draftId) : null;
  if (draft?.authorId === userId) ctx.em.remove(draft);
  await saveNew(ctx, rows, 'conversations.errors.again');
  return { threadIds, watched };
}
