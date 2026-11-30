import { uuidv7 } from '@buffcore/db';
import type { Ctx } from '@buffcore/server';
import { type Line, type Message, MessageEntity } from './entity.ts';
import type { Checks } from './mail.ts';

/**
 * Keep using Gmail or Outlook (C-099), the mail that belongs to forwarding itself: Gmail's confirmation,
 * which carries the code she copies back, and the test email Reach sent that came back through her
 * forwarding. Neither is customer mail, so neither opens a conversation. Nothing here asks for a
 * password or logs in anywhere: forwarding is set in her own mailbox.
 */

/** Who Gmail's confirmation comes from. */
export const GMAIL_SENDER = 'forwarding-noreply@google.com';

/** A test email's token in its subject: random, so only a mail Reach sent is taken for its own test. */
const TOKEN = /\[(fwd-[0-9a-f]{8})\]/;

/** A fresh token for a test email. */
export const newToken = () => `fwd-${uuidv7().slice(-8)}`;

/** The token in a subject, or null. */
export const tokenOf = (subject: string) => TOKEN.exec(subject)?.[1] ?? null;

/**
 * What a caught mail's `providerId` says (an arrived mail has none of its own): it is forwarding's, so
 * a code is read only from mail that passed the checks below, never from one that merely looks like it.
 */
export const CAUGHT = 'reach:forwarding';

/** The subjects of a test email carry a token between brackets: how a test is found among sent mail. */
export const TEST_LIKE = '%[fwd-%';

/** The first address in some words, without the punctuation that ends a sentence. */
const addressIn = (words: string) =>
  /[^\s@<>"'()]+@[^\s@<>"'()]+/
    .exec(words)?.[0]
    .replace(/[.,;:!]+$/, '')
    .toLowerCase() ?? null;

/**
 * Gmail's confirmation, as it comes in any language: from Google's forwarding sender, naming the mailbox
 * in its subject and carrying a nine-digit code. The mailbox it is for and the code, or null.
 */
export function gmailConfirmation(from: string, subject: string, body: string) {
  if (from !== GMAIL_SENDER) return null;
  const mailbox = addressIn(subject);
  const code = /(?<!\d)\d{9}(?!\d)/.exec(body)?.[0];
  return mailbox && code ? { mailbox, code } : null;
}

/**
 * Whether a mail that arrived on a line is forwarding's own: a confirmation from Gmail (not spam, and
 * from a sender the provider could confirm when it checked), or a test email Reach sent on that line,
 * known by its token. Such a mail is marked (`CAUGHT`) and kept, so the screen can find it, and goes no
 * further. The caller saves the mark.
 */
export async function isForwardingMail(
  ctx: Ctx,
  line: Line,
  row: Message,
  checks: Checks | undefined,
): Promise<boolean> {
  const vouched = !checks?.spam && checks?.sender !== 'unconfirmed';
  const token = tokenOf(row.subject);
  const sent = token
    ? await ctx.em.count(MessageEntity, {
        accountId: line.accountId,
        lineId: line.id,
        direction: 'out',
        subject: { $like: `%[${token}]%` },
      })
    : 0;
  const caught =
    (vouched && gmailConfirmation(row.peer, row.subject, row.body) !== null) || sent > 0;
  if (caught) row.providerId = CAUGHT;
  return caught;
}
