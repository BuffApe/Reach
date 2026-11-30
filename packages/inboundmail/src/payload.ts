import type { InboundMail } from '@buffcore/modules/notifications';

/** A mail as the parser read it: the only shape the rest of this package knows. */
export interface Parsed {
  from: string | null;
  subject: string;
  text: string;
  html: string | null;
  attachments: { name: string | null; type: string; inline: boolean; bytes: number }[];
}

/** The most attachments one mail lists (channels reads up to this many). */
export const MAX_FILES = 200;

/** What `channels.take_mail` takes: the mail as an email arriving, and the addresses it was delivered to. */
export interface Payload {
  envelopeTo: string[];
  from: string;
  subject: string;
  body: string;
  html?: string;
  files?: { name: string; type: string; bytes: number }[];
  checks: { spam?: true; virus?: true };
  inReplyTo?: string;
  references?: string[];
}

/**
 * What channels is asked to place. The provider's own verdicts, never a header of the mail, are the
 * checks (a verdict it did not give is left unsaid). Reply headers come from what BuffCore read, so the
 * thread is found the way BuffCore found it. A mail with no sender cannot be answered or placed: null.
 * Pictures a mail shows inside itself are not attachments; what a person attached is listed by name.
 */
export function payloadOf(mail: InboundMail, parsed: Parsed): Payload | null {
  if (!parsed.from) return null;
  const files = parsed.attachments
    .filter((file) => !file.inline)
    .slice(0, MAX_FILES)
    .map((file, i) => ({
      name: file.name?.trim() || `file-${i + 1}`,
      type: file.type,
      bytes: file.bytes,
    }));
  return {
    envelopeTo: [...mail.envelopeTo],
    from: parsed.from,
    subject: parsed.subject,
    body: parsed.text,
    ...(parsed.html ? { html: parsed.html } : {}),
    ...(files.length ? { files } : {}),
    checks: {
      ...(mail.verdicts.spam === 'fail' ? { spam: true as const } : {}),
      ...(mail.verdicts.virus === 'fail' ? { virus: true as const } : {}),
    },
    ...(mail.inReplyTo ? { inReplyTo: mail.inReplyTo } : {}),
    ...(mail.references?.length ? { references: [...mail.references] } : {}),
  };
}
