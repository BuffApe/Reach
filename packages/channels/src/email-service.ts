import { uuidv7 } from '@buffcore/db';
import { callerAccountId, type OutgoingMail, sendMail } from '@buffcore/server';
import { type Adapter, type Outgoing, registerAdapter } from './adapter.ts';
import { emailSimulator } from './email.ts';

const escapeHtml = (text: string) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Paragraphs for a blank line between them, a line break for a single newline. */
const paragraphs = (text: string) =>
  text
    .split(/\n{2,}/)
    .map((part) => `<p>${escapeHtml(part).replace(/\n/g, '<br>')}</p>`)
    .join('');

function layoutHtml(text: string, style?: Outgoing['layoutStyle']) {
  const html = paragraphs(text);
  if (!style) return html;
  const edge = style === 'bold' ? '6px solid #293346' : '1px solid #d9dde4';
  const background = style === 'soft' ? '#f5f6f8' : '#ffffff';
  return `<div style="max-width:600px;margin:auto;padding:24px;border-top:${edge};background:${background};color:#20242c">${html}</div>`;
}

/** The longest sender name one email carries (BuffCore's `FROM_NAME_MAX`): a longer one is cut. */
const NAME_MAX = 78;

/** The sender's name as BuffCore takes it: on one line, cut to its length; none when nothing is left. */
const nameOf = (name: string | null) => {
  const one = (name ?? '').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX).trim();
  return one ? { fromName: one } : {};
};

/**
 * The one-click unsubscribe headers (C-139, RFC 8058), for an https address only: that is what Gmail
 * and Yahoo follow, and all BuffCore sends. Development's loopback http address stays in the words.
 */
const unsubscribeOf = (url: string | undefined) =>
  url?.startsWith('https://') ? { listUnsubscribe: { url, oneClick: true } } : {};

/**
 * The mail BuffCore sends for a message: the body and the host's footer, as text and as HTML, under
 * the sender's name (C-139). With `account` (the workspace that sends it, C-096) Amazon SES sends it
 * as that workspace's own tenant and tags it, so its bounces and complaints name the workspace and
 * pause no other; Resend and SMTP carry it and ignore it.
 */
export function mailOf(
  line: { address: string; ownAddress?: boolean; replyTo?: string },
  message: Outgoing,
  key?: string,
  account?: string,
): OutgoingMail {
  const words = message.cc.length
    ? `Cc: ${message.cc.join(', ')}\n\n${message.body}`
    : message.body;
  const text = message.footer ? `${words}\n\n${message.footer}` : words;
  const replyTo = message.replyTo ?? line.replyTo ?? (line.ownAddress ? null : line.address);
  return {
    to: message.to,
    subject: message.subject,
    html: layoutHtml(text, message.layoutStyle),
    text,
    ...nameOf(message.fromName),
    ...unsubscribeOf(message.unsubscribe),
    // On a domain SES verified for her (C-097) the mail is from the line's own address, so a reply
    // comes back to it with no help (C-095's interim reply-to falls away). Otherwise the service
    // sends from its one address and replies come to the line (or where the sender said).
    ...(line.ownAddress ? { from: line.address } : {}),
    ...(replyTo ? { replyTo } : {}),
    ...(message.inReplyTo ? { inReplyTo: message.inReplyTo } : {}),
    ...(message.references.length ? { references: message.references } : {}),
    template: 'channels.message',
    ...(account ? { account } : {}),
    ...(key ? { idempotencyKey: key } : {}),
  };
}

/**
 * The email adapter the running app uses: every message leaves through BuffCore's email service
 * (`sendMail`: Resend, Amazon SES, or any mail server by SMTP). With none on, development writes the mail to
 * `.ape/emails` and tests keep it in BuffCore's outbox; those give no id, so the row keeps a
 * `local_` one. Nothing here learns of a delivery: a send is "sent", and a provider's report
 * (arriving through `receive`) is what says more. SMTP reports none, so its rows stay "sent".
 */
export const emailService: Adapter = {
  ...emailSimulator,
  send: async (ctx, line, message) => {
    // Every send names the workspace it is for: SES makes its tenant before the first one goes.
    const account = callerAccountId(ctx);
    const key = message.deliveryRef ? `${account}:${message.deliveryRef}` : ctx.job?.key;
    const id = await sendMail(ctx.app, mailOf(line, message, key, account));
    return { providerId: id ?? `local_${uuidv7()}`, status: 'sent' };
  },
};

registerAdapter(emailService);
