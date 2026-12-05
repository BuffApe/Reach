/** What a line is made of: an email address, a phone number, a push channel or an in-app one. */
export const LINE_KINDS = ['email', 'phone', 'push', 'in_app'] as const;
export type LineKind = (typeof LINE_KINDS)[number];

/** What a line can do. `texts` is written messages (an email, a text); `receive_only` never sends. */
export const CAPABILITIES = ['voice', 'texts', 'both', 'receive_only'] as const;
export type Capability = (typeof CAPABILITIES)[number];

/** What a line is for. */
export const PURPOSES = ['sales', 'support', 'social_sign_ups', 'founder'] as const;
export type Purpose = (typeof PURPOSES)[number];

export const LINE_STATUSES = ['active', 'paused'] as const;
export type LineStatus = (typeof LINE_STATUSES)[number];

export const DIRECTIONS = ['out', 'in'] as const;
export type Direction = (typeof DIRECTIONS)[number];

/** Where a message is. `received` is for what came in; the rest follow a send. */
export const MESSAGE_STATUSES = [
  'queued',
  'sent',
  'delivered',
  'bounced',
  'complained',
  'received',
] as const;
export type MessageStatus = (typeof MESSAGE_STATUSES)[number];

/** What a provider can report about a send. */
export const REPORTED = ['sent', 'delivered', 'bounced', 'complained'] as const;
export type Reported = (typeof REPORTED)[number];

/** The kind of agreement a person must have given before a channel may reach them. */
export type ConsentKind = 'email' | 'text' | 'call' | 'push' | 'in_app';

/**
 * Where a domain, or one of its records, stands: not seen yet, right, or wrong. A domain is ready
 * when every record is; it is wrong when any record is.
 */
export const DOMAIN_STATES = ['pending', 'ready', 'wrong'] as const;
export type DomainState = (typeof DOMAIN_STATES)[number];

/**
 * The email services a domain's records can come from: Amazon SES in our cloud, Resend, or a mail
 * server by SMTP. Only SES sends as her own domain; the other two send from their own address (C-139).
 */
export const EMAIL_SERVICES = ['ses', 'resend', 'smtp'] as const;
export type EmailService = (typeof EMAIL_SERVICES)[number];

/** Whether a service sends as a member's own domain, so it gives records of its own (SES alone). */
export const sendsAsHer = (service: EmailService) => service === 'ses';

/**
 * What a record does, in the order they are shown (C-097): it signs the mail as hers, catches the
 * address bounces come back to, says where mail may come from (SPF), or says what to do with fakes
 * (DMARC).
 */
export const SENDING_PURPOSES = ['sign', 'bounces', 'allowed', 'policy'] as const;
export type SendingPurpose = (typeof SENDING_PURPOSES)[number];

/**
 * A domain's rows in that list are of three kinds (C-101): the records for sending above, the one
 * that brings mail in (`receive`), and the mail records her provider had before she replaced them,
 * kept to put back (`undo`), since real DNS no longer has them afterwards.
 */
export const RECORD_PURPOSES = [...SENDING_PURPOSES, 'receive', 'undo', 'route', 'kept'] as const;
export type RecordPurpose = (typeof RECORD_PURPOSES)[number];

/**
 * Keeping a provider for some inboxes (C-117) adds two more kinds of row: the route the provider is
 * asked to add (`route`, one per domain) and each address that stays at the provider (`kept`), so
 * Reach never claims it. Whose steps the provider follows in its admin.
 */
export const SPLIT_FAMILIES = ['google', 'microsoft', 'zoho'] as const;
export type SplitFamily = (typeof SPLIT_FAMILIES)[number];

/** Where the steps stand: shown, the test mail out, it did not arrive, it came, working. */
export const SPLIT_STATES = ['steps', 'waiting', 'failed', 'free', 'on'] as const;
export type SplitState = (typeof SPLIT_STATES)[number];

/** The test mail's address: one no provider has, so only the route can bring it here. */
export const TEST_LOCAL = 'reach-test-4821';

/** Where mail comes in: every address on the domain, or a subdomain that is Reach's alone. */
export const RECEIVE_WAYS = ['domain', 'subdomain'] as const;
export type ReceiveWay = (typeof RECEIVE_WAYS)[number];

export const RECORD_TYPES = ['TXT', 'CNAME', 'MX'] as const;
export type RecordType = (typeof RECORD_TYPES)[number];

/** How a shared address signs a reply (C-113): with the name of whoever wrote it, or its own name. */
export const SIGN_AS = ['person', 'address'] as const;
export type SignAs = (typeof SIGN_AS)[number];

/** How a yes to send as someone ended: it was taken back, its time came, or the member left the team. */
export const ENDED_HOWS = ['taken', 'time', 'removed'] as const;
export type EndedHow = (typeof ENDED_HOWS)[number];

/**
 * Where her mail is now, when it is forwarded into Reach (C-099): Gmail, Google Workspace, Outlook,
 * Microsoft 365 or a provider Reach does not know. Nothing about it is a login: no password is kept.
 */
export const FORWARD_PROVIDERS = ['gmail', 'workspace', 'outlook', 'm365', 'other'] as const;
export type ForwardProvider = (typeof FORWARD_PROVIDERS)[number];

/** How long a record may be missing before it is called wrong: DNS needs time to spread. */
export const WAIT_MS = 60 * 60 * 1000;
