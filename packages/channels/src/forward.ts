import type { Ctx } from '@buffcore/server';
import type { z } from 'zod';
import { adapterFor } from './adapter.ts';
import { domainOfAddress } from './domains.ts';
import { DomainEntity, type Line, LineEntity, MessageEntity } from './entity.ts';
import type { forwarding, keepForwarding } from './forward-contract.ts';
import {
  CAUGHT,
  GMAIL_SENDER,
  gmailConfirmation,
  newToken,
  TEST_LIKE,
  tokenOf,
} from './forward-mail.ts';
import { refuse } from './lines.ts';
import { sendMessage } from './messages.ts';

type Forwarding = z.infer<typeof forwarding>;

/** A mailbox as it is kept, or null when it is not an address. */
const mailboxOf = (address: string) => adapterFor('email')?.normalize(address) ?? null;

/**
 * Her Reach address: the oldest email line the workspace has that is on none of its own domains (the
 * address its first email went from). Mail forwarded into Reach arrives on it. Refused before it has one.
 */
async function reachLineOf(ctx: Ctx, accountId: string): Promise<Line> {
  const [lines, domains] = await Promise.all([
    ctx.em.find(LineEntity, { accountId, kind: 'email' }, { orderBy: { id: 'asc' } }),
    ctx.em.find(DomainEntity, { accountId }),
  ]);
  const hers = new Set(domains.map((domain) => domain.name));
  const line = lines.find((one) => !hers.has(domainOfAddress(one.address)));
  if (!line) throw refuse('channels.errors.noReachAddress');
  return line;
}

/** The code in Gmail's latest confirmation for a mailbox, once it reached the Reach address. */
async function codeFor(ctx: Ctx, line: Line, mailbox: string) {
  const mails = await ctx.em.find(
    MessageEntity,
    {
      accountId: line.accountId,
      lineId: line.id,
      direction: 'in',
      peer: GMAIL_SENDER,
      providerId: CAUGHT,
    },
    { orderBy: { createdAt: 'desc', id: 'desc' }, limit: 20 },
  );
  for (const mail of mails) {
    const found = gmailConfirmation(mail.peer, mail.subject, mail.body);
    if (found?.mailbox === mailbox) return found.code;
  }
  return null;
}

/**
 * How the latest test email to a mailbox went: none sent, sent and not back yet (it can take a minute,
 * or Gmail waits for its code), or back at the Reach address through her forwarding.
 */
async function testOf(ctx: Ctx, line: Line, mailbox: string): Promise<Forwarding['test']> {
  const sent = await ctx.em.findOne(
    MessageEntity,
    {
      accountId: line.accountId,
      lineId: line.id,
      direction: 'out',
      peer: mailbox,
      subject: { $like: TEST_LIKE },
    },
    { orderBy: { createdAt: 'desc', id: 'desc' } },
  );
  const token = sent ? tokenOf(sent.subject) : null;
  if (!sent || !token) return 'none';
  const back = await ctx.em.count(MessageEntity, {
    accountId: line.accountId,
    lineId: line.id,
    direction: 'in',
    subject: { $like: `%[${token}]%` },
  });
  return back > 0 ? 'arrived' : 'missing';
}

/**
 * Where forwarding stands for the mailbox she is on (the one kept, else the one asked about): the Reach
 * address, Gmail's code, the test, and the line once kept.
 */
export async function forwardingOf(
  ctx: Ctx,
  accountId: string,
  asked?: string,
): Promise<Forwarding> {
  const line = await reachLineOf(ctx, accountId);
  const kept =
    line.forwardedFrom && line.forwardedVia
      ? { lineId: line.id, from: line.forwardedFrom, provider: line.forwardedVia }
      : null;
  const mailbox = kept?.from ?? (asked ? mailboxOf(asked) : null);
  return {
    reach: line.address,
    code: mailbox ? await codeFor(ctx, line, mailbox) : null,
    test: mailbox ? await testOf(ctx, line, mailbox) : 'none',
    kept,
  };
}

/**
 * Send the test email from the Reach address to the mailbox she forwards from. It goes by the same door
 * every send does, so it reaches only where the Reach address may send (its owner's own address, until
 * a domain of its own is ready); the subject carries a token the forwarded copy brings back.
 */
export async function sendTest(ctx: Ctx, accountId: string, personId: string, from: string) {
  const mailbox = mailboxOf(from);
  if (!mailbox) throw refuse('channels.errors.address');
  const line = await reachLineOf(ctx, accountId);
  if (line.forwardedFrom && line.forwardedFrom !== mailbox)
    throw refuse('channels.errors.forwardKept');
  await sendMessage(
    ctx,
    accountId,
    {
      lineId: line.id,
      to: mailbox,
      subject: ctx.t('channels.forward.testSubject', { token: newToken() }),
      body: ctx.t('channels.forward.testBody', { address: line.address }),
    },
    personId,
  );
  return forwardingOf(ctx, accountId, mailbox);
}

/**
 * Keep the Reach address as the line forwarded from her mailbox, once the test email to that mailbox came
 * back. The mailbox and provider stay as they were tested: the same again changes nothing, another is
 * refused.
 */
export async function keepLine(
  ctx: Ctx,
  accountId: string,
  body: z.infer<typeof keepForwarding.body>,
) {
  const mailbox = mailboxOf(body.from);
  if (!mailbox) throw refuse('channels.errors.address');
  const line = await reachLineOf(ctx, accountId);
  if (line.forwardedFrom) {
    if (line.forwardedFrom !== mailbox || line.forwardedVia !== body.provider) {
      throw refuse('channels.errors.forwardKept');
    }
    return forwardingOf(ctx, accountId);
  }
  if ((await testOf(ctx, line, mailbox)) !== 'arrived')
    throw refuse('channels.errors.forwardNotBack');
  line.forwardedFrom = mailbox;
  line.forwardedVia = body.provider;
  await ctx.em.flush();
  return forwardingOf(ctx, accountId);
}
