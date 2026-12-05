import { emit } from '@buffcore/modules/events';
import { type Ctx, notFound, pageOf, settingsOf } from '@buffcore/server';
import type { z } from 'zod';
import { type Adapter, adapterFor, type Outgoing } from './adapter.ts';
import type { listMessages, quote, receive, send } from './contract.ts';
import { domainOfAddress, readyService } from './domains.ts';
import { type Line, LineEntity, type Message, MessageEntity, toMessage } from './entity.ts';
import { isForwardingMail } from './forward-mail.ts';
import { limitedTo } from './hold.ts';
import { handOff, isForgotten } from './inbound.ts';
import { hiddenLineIds, lineOf, refuse } from './lines.ts';
import { readMail } from './mail.ts';
import { replyAddressOf } from './receive.ts';
import { recordSourceInUse } from './record-source.ts';
import { recordUse, sendingAs } from './send-as.ts';
import { senderName } from './sender-name.ts';
import { noteReturned } from './split-mail.ts';
import type { LineKind } from './vocabulary.ts';

/** What the host sets for the channels (`settings.channels` in its composition). */
export interface Settings {
  /** A line added under every email's body, e.g. "Sent with …"; none when the host sets none. */
  footer: string | null;
}

const adapterOf = (line: Line): Adapter => {
  const adapter = adapterFor(line.kind);
  if (!adapter) throw refuse('channels.errors.noAdapter');
  return adapter;
};

/**
 * Say where a message is: an event about it, in the write's transaction. It names the workspace the
 * message belongs to (`account`): a provider's key acts for none, and whoever listens (C-041 counts
 * replies per workspace) is told no more than the event says.
 */
const announce = (ctx: Ctx, row: Message) =>
  emit(ctx, 'channels.message_status', {
    subject: { type: 'message', id: row.id },
    props: {
      account: row.accountId,
      channel: row.channel,
      direction: row.direction,
      status: row.status,
    },
  });

/** What it would cost to send `count` messages on a line, and the consent that channel needs. */
export async function priceOf(ctx: Ctx, accountId: string, query: z.infer<typeof quote.query>) {
  const line = await lineOf(ctx, accountId, query.lineId);
  const adapter = adapterOf(line);
  const one = adapter.cost({
    to: line.address,
    subject: '',
    body: '',
    footer: null,
    fromName: null,
    replyTo: null,
    inReplyTo: null,
    references: [],
    cc: [],
  });
  return { costCents: one * query.count, consent: adapter.consent };
}

/** Send on a line: the record is queued, handed to the adapter, then says what came back. */
export async function sendMessage(
  ctx: Ctx,
  accountId: string,
  body: z.infer<typeof send.body>,
  personId: string,
) {
  const line = await lineOf(ctx, accountId, body.lineId);
  if (line.status !== 'active') throw refuse('channels.errors.paused');
  if (line.capabilities === 'receive_only') throw refuse('channels.errors.receiveOnly');
  const adapter = adapterOf(line);
  const to = adapter.normalize(body.to);
  if (!to) throw refuse('channels.errors.address');
  // Q7: until the line's domain is ready, only its owner's own address, and replies come back to it.
  const limit = await limitedTo(ctx, accountId, line);
  if (limit !== null && to !== limit) throw refuse('channels.errors.ownAddressOnly');
  // C-113: on someone's own address, a teammate sends only under their yes, and as them: their name.
  const as = await sendingAs(ctx, accountId, line, personId);
  // C-139: every email carries a name: its owner's on an own address, else the writer's or the business's.
  const fromName = await senderName(ctx, line, as, body.fromName);
  const outgoing: Outgoing = {
    to,
    subject: body.subject,
    body: body.body,
    footer: settingsOf<Settings>(ctx.app, 'channels').footer,
    fromName,
    replyTo: limit ?? (body.replyTo ? (adapter.normalize(body.replyTo) ?? null) : null),
    inReplyTo: body.inReplyTo ?? null,
    references: body.references ?? [],
    ...(body.layoutStyle ? { layoutStyle: body.layoutStyle } : {}),
    ...(body.deliveryRef ? { deliveryRef: body.deliveryRef } : {}),
    ...(body.unsubscribe ? { unsubscribe: body.unsubscribe } : {}),
    cc: (body.cc ?? []).flatMap((address) => adapter.normalize(address) ?? []),
  };
  if (body.replyTo && !outgoing.replyTo) throw refuse('channels.errors.address');
  const row = ctx.em.create(MessageEntity, {
    accountId,
    lineId: line.id,
    channel: line.kind,
    direction: 'out',
    personId: body.personId ?? null,
    peer: to,
    subject: body.subject,
    body: body.body,
    status: 'queued',
    providerId: null,
    costCents: adapter.cost(outgoing),
    sentBy: as ? personId : null,
    createdAt: new Date(),
  });
  await ctx.em.flush();
  if (as) await recordUse(ctx, line, personId, as.grantId, row.id);
  await announce(ctx, row);
  // C-097: on a domain SES verified for her, the mail goes from the line's own address, while SES is
  // the service in use (C-139): Resend and a mail server send only from their own.
  const own =
    limit === null &&
    line.kind === 'email' &&
    (await readyService(ctx, accountId, line.address)) === 'ses' &&
    (await recordSourceInUse(ctx)).service === 'ses';
  // C-101: when her mail comes in on a subdomain, replies go to the line's address there.
  const replyTo = own ? await replyAddressOf(ctx, accountId, line.address) : null;
  const sent = await adapter.send(
    ctx,
    {
      address: line.address,
      domain: domainOfAddress(line.address),
      domainReady: limit === null,
      ...(own ? { ownAddress: true } : {}),
      ...(replyTo ? { replyTo } : {}),
    },
    outgoing,
  );
  row.providerId = sent.providerId;
  row.status = sent.status;
  await ctx.em.flush();
  await announce(ctx, row);
  return toMessage(row);
}

const SETTLED = new Set<Message['status']>(['delivered', 'bounced', 'complained']);

/**
 * What a provider posted: a message that arrived on one of the account's lines, or a report on an
 * earlier send. Anything else, or anything for a line or a send the account doesn't have, is ignored.
 */
export async function takeFromProvider(
  ctx: Ctx,
  accountId: string,
  kind: LineKind,
  payload: z.infer<typeof receive.body>,
): Promise<'stored' | 'updated' | 'ignored'> {
  const adapter = adapterFor(kind);
  const got = adapter?.receive(payload);
  if (!adapter || !got) return 'ignored';
  if (got.type === 'status') {
    const row = await ctx.em.findOne(MessageEntity, {
      accountId,
      channel: kind,
      direction: 'out',
      providerId: got.providerId,
    });
    if (!row) return 'ignored';
    // The email adapter is the source of open reports.
    if (got.status === 'opened') {
      row.openedAt ??= new Date();
      await ctx.em.flush();
      return 'updated';
    }
    // A late "sent" never takes back a delivery or a bounce.
    if (got.status === 'sent' && SETTLED.has(row.status)) return 'ignored';
    row.status = got.status;
    // C-117: the provider sent a route's test mail back.
    await noteReturned(ctx, row);
    await ctx.em.flush();
    await announce(ctx, row);
    return 'updated';
  }
  const [to, from] = [adapter.normalize(got.to), adapter.normalize(got.from)];
  const line = to ? await ctx.em.findOne(LineEntity, { accountId, kind, address: to }) : null;
  // Mail the provider marked as a virus never reaches the inbox (C-112): nothing of it is kept.
  if (!line || !from || got.checks?.virus) return 'ignored';
  // The address of someone who was forgotten brings nothing back (C-042): their mail is not kept.
  if (await isForgotten(ctx, accountId, from)) return 'ignored';
  const { body, mail } = readMail({
    from,
    subject: got.subject,
    body: got.body,
    html: got.html,
    files: got.files,
    checks: got.checks,
  });
  const row = ctx.em.create(MessageEntity, {
    accountId,
    lineId: line.id,
    channel: kind,
    direction: 'in',
    personId: null,
    peer: from,
    subject: got.subject,
    body,
    status: 'received',
    providerId: null,
    costCents: 0,
    sentBy: null,
    createdAt: new Date(),
  });
  await ctx.em.flush();
  // Gmail's confirmation and a forwarding test (C-099) are kept for the forwarding screen, not opened.
  if (await isForwardingMail(ctx, line, row, got.checks)) {
    await ctx.em.flush();
    await announce(ctx, row);
    return 'stored';
  }
  const handed = await handOff(
    ctx,
    accountId,
    line,
    row,
    { mail, spam: got.checks?.spam === true },
    // What the mail answers (C-023): the Message-ID it replies to, and the conversation's before it.
    { inReplyTo: got.inReplyTo, references: got.references ?? [] },
  );
  await ctx.em.flush();
  await announce(ctx, row);
  if (handed === 'stopped') await tellStopped(ctx, accountId, line, row);
  return 'stored';
}

/**
 * Tell a person their stop is honoured, on the line they wrote to. A reply that asks to stop is not
 * refused for want of consent (the gate is for what we start), and one that cannot go out (the line's
 * domain is not ready, it only receives) leaves the stop honoured all the same.
 */
async function tellStopped(ctx: Ctx, accountId: string, line: Line, row: Message) {
  try {
    // Sent as the line itself (its owner), never as a teammate who would need a yes (C-113).
    await sendMessage(
      ctx,
      accountId,
      {
        lineId: line.id,
        to: row.peer,
        subject: ctx.t('channels.inbound.stoppedSubject'),
        body: ctx.t('channels.inbound.stoppedBody'),
        ...(row.personId ? { personId: row.personId } : {}),
      },
      line.ownerId ?? '',
    );
  } catch (error) {
    // The stop is already written: failing to say so must not fail the provider's call, or have it resent.
    ctx.log.warn({ err: error }, 'channels: could not tell a person their stop was honoured');
  }
}

/** One message of the account's, as much as another package needs to know it is theirs; 404 when it is not, or is hidden from the caller. */
export async function factsOfMessage(ctx: Ctx, accountId: string, personId: string, id: string) {
  const row = await ctx.em.findOne(MessageEntity, { id, accountId });
  if (!row || (await hiddenLineIds(ctx, accountId, personId)).includes(row.lineId)) {
    throw notFound();
  }
  return {
    message: { id: row.id, lineId: row.lineId, direction: row.direction, subject: row.subject },
  };
}

/** A page of messages, newest first. Login codes on a private line show to its owner only. */
export async function pageOfMessages(
  ctx: Ctx,
  accountId: string,
  personId: string,
  query: z.infer<typeof listMessages.query>,
) {
  const hidden = await hiddenLineIds(ctx, accountId, personId);
  if (query.lineId && hidden.includes(query.lineId)) return pageOf([], query.limit);
  const rows = await ctx.em.find(
    MessageEntity,
    {
      accountId,
      lineId: query.lineId ?? { $nin: hidden },
      ...(query.direction ? { direction: query.direction } : {}),
      ...(query.personId ? { personId: query.personId } : {}),
      ...(query.cursor ? { id: { $lt: query.cursor } } : {}),
    },
    { orderBy: { id: 'desc' }, limit: query.limit + 1 },
  );
  return pageOf(rows.map(toMessage), query.limit);
}
