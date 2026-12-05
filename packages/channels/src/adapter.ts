import type { Ctx } from '@buffcore/server';
import type { Checks } from './mail.ts';
import type { Attachment } from './mail-files.ts';
import type { Capability, ConsentKind, LineKind, Reported } from './vocabulary.ts';

/**
 * What a send carries to a provider. `footer` is the host's line, when it set one. `fromName` is the
 * name the mail shows beside its address (C-139), and `replyTo` where a reply goes instead of the
 * line. `unsubscribe` is a marketing or update email's one-click address (RFC 8058). `inReplyTo` and
 * `references` (oldest first) are the Message-IDs of the conversation it continues.
 */
export interface Outgoing {
  to: string;
  subject: string;
  body: string;
  footer: string | null;
  fromName: string | null;
  layoutStyle?: 'plain' | 'bold' | 'soft';
  deliveryRef?: string;
  unsubscribe?: string;
  replyTo: string | null;
  inReplyTo: string | null;
  references: readonly string[];
  /** Who else it went to (C-111): said above the words, since the provider's mail has no Cc header yet. */
  cc: readonly string[];
}

/**
 * The line a send goes through: its address, the domain that is on, and whether that is ready (Q7).
 * `ownAddress` is set when that domain is ready at an email service that sends as it (Amazon SES,
 * C-097): the mail then goes from the line's own address. `replyTo` is where replies come instead of
 * that address, when the domain's mail comes in on a subdomain (C-101).
 */
export interface SendingLine {
  address: string;
  domain: string;
  domainReady: boolean;
  ownAddress?: boolean;
  replyTo?: string;
}

/** What a provider says about a send: its own id for it, and where it got to. */
export interface Sent {
  providerId: string;
  status: Reported;
}

/** What an email may bring besides its words. */
interface Extras {
  html?: string | undefined;
  files?: Attachment[] | undefined;
  checks?: Checks | undefined;
}

/**
 * What a provider hands over when something arrives, or when it reports on an earlier send. An email
 * may come with its HTML, its attachments (names and sizes) and the provider's checks (C-112, C-098).
 */
export type Received =
  | ({
      type: 'message';
      to: string;
      from: string;
      subject: string;
      body: string;
      /** The reply headers: the Message-ID this answers, and the conversation's before it (C-023). */
      inReplyTo?: string | undefined;
      references?: readonly string[] | undefined;
    } & Extras)
  | { type: 'status'; providerId: string; status: Reported | 'opened' };

/**
 * What every channel implements; a new channel is a new adapter and nothing else. A provider's
 * adapter reaches it through `outbound(ctx)`, so it declares its host and its `places` in the
 * extension's manifest when it lands.
 */
export interface Adapter {
  kind: LineKind;
  /** What a line of this kind may be set to; the first is its default. */
  capabilities: readonly [Capability, ...Capability[]];
  /** The agreement a person must have given before this channel may reach them. */
  consent: ConsentKind;
  /** An address in the form this channel keeps it, or null when it is not one. */
  normalize(address: string): string | null;
  /** What one send costs, in cents (a fraction of one for an email). */
  cost(message: Outgoing): number;
  /** Send on a line. A bounce or a complaint is an answer, not an error; an outage throws. */
  send(ctx: Ctx, line: SendingLine, message: Outgoing): Promise<Sent>;
  /** Read the body a provider posted; null for anything this channel does not understand. */
  receive(payload: unknown): Received | null;
}

const adapters = new Map<LineKind, Adapter>();

/** Add a channel. Later changes add texts, calls and push the same way. */
export function registerAdapter(adapter: Adapter): void {
  adapters.set(adapter.kind, adapter);
}

/** The adapter for a kind of line, or undefined while that channel has none. */
export const adapterFor = (kind: LineKind): Adapter | undefined => adapters.get(kind);
