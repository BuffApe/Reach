import { type Channel, type ContentType, type Kind, MARKETING_CONTENT } from './vocabulary.ts';

/** What the gate reads of a message: how it goes, what it is about, and the words that must be in it. */
export interface Message {
  channel: Channel;
  /** The flow that sends it marks a receipt, a sign-in code or a password reset as transactional. */
  transactional: boolean;
  contentType?: ContentType | undefined;
  /** An email's subject line, which the spam check reads with the words. */
  subject?: string | undefined;
  body: string;
  /** The link an email's unsubscribe goes to; it must be in the body. */
  unsubscribeLink?: string | undefined;
}

/** A text says how to stop: "Reply STOP to opt out". */
const STOP_LINE = /\b(?:reply|text|send)\s+stop\b/i;

/**
 * What a message is for the law. One marked transactional that is about a marketing content type is
 * marketing in disguise, and is treated as marketing: it needs consent like any other.
 */
export function kindOf(message: Message): { kind: Kind; disguised: boolean } {
  const marketing = message.contentType
    ? (MARKETING_CONTENT as readonly string[]).includes(message.contentType)
    : false;
  if (!message.transactional) return { kind: 'marketing', disguised: false };
  return marketing
    ? { kind: 'marketing', disguised: true }
    : { kind: 'transactional', disguised: false };
}

/** Whether a link is a real https address, the kind a person can follow. */
const isLink = (link: string) => {
  try {
    return new URL(link).protocol === 'https:';
  } catch {
    return false;
  }
};

/**
 * What a message that is not transactional is missing: an email needs its unsubscribe link in the
 * body, a text needs the STOP line. A transactional message carries neither (it links to preferences).
 */
export function missing(message: Message, kind: Kind): 'noUnsubscribe' | 'noStop' | null {
  if (kind === 'transactional') return null;
  if (message.channel === 'email') {
    const link = message.unsubscribeLink;
    return link && isLink(link) && message.body.includes(link) ? null : 'noUnsubscribe';
  }
  return STOP_LINE.test(message.body) ? null : 'noStop';
}
