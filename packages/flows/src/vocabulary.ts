/** What a person agrees to, by channel: email and texts (push and in-app come with their own changes). */
export const CHANNELS = ['email', 'text'] as const;
export type Channel = (typeof CHANNELS)[number];

/** What the gate says for each person: send now, never send this one, or wait (and until when, when it knows). */
export const RESULTS = ['send', 'skip', 'hold'] as const;
export type Result = (typeof RESULTS)[number];

/**
 * The checks the gate runs, in the order it runs them. The later gate changes (cost, fatigue, spam,
 * promises) add their own to this list.
 */
export const CHECKS = [
  'consent',
  'fatigue',
  'content',
  'spam',
  'postal',
  'quiet-hours',
  'daily',
  'cost',
] as const;
export type Check = (typeof CHECKS)[number];

/**
 * Fatigue (C-063): the most emails one person gets in a week by default. The workspace owner
 * can save a limit, and a gate caller can ask for a stricter one (C-082).
 */
export const DEFAULT_LIMIT = 5;
export const WEEKLY_LIMIT_CHOICES = [2, 3, DEFAULT_LIMIT, 7] as const;
export const MAX_LIMIT = 50;
/** How far back "this week" reaches. */
export const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * A new workspace's daily limit (C-096), kept so one business's first sends cannot hurt its sending
 * reputation: it sends at most `NEW_DAILY_LIMIT` marketing emails in any 24 hours until it has sent
 * `CLEAN_EMAILS` emails with no pause on bounces since (a pause that is resumed starts the count again).
 */
export const NEW_DAILY_LIMIT = 50;
export const CLEAN_EMAILS = 500;
export const DAY_MS = 24 * 60 * 60 * 1000;

/** How long a postal address may be, so a screen can show it whole. */
export const ADDRESS_MAX = 500;

/** Quiet hours, in the person's own time zone: from 9 pm until 8 am (Q8). */
export const QUIET_FROM_HOUR = 21;
export const QUIET_UNTIL_HOUR = 8;

/** What a message is about, as the flow that sends it says. A message with none is a plain reply. */
export const TRANSACTIONAL_CONTENT = ['receipt', 'login-code', 'password-reset'] as const;
export const MARKETING_CONTENT = [
  'newsletter',
  'offer',
  'promotion',
  'update',
  'win-back',
] as const;
export const CONTENT_TYPES = [...TRANSACTIONAL_CONTENT, ...MARKETING_CONTENT] as const;
export type ContentType = (typeof CONTENT_TYPES)[number];

/** Whether a message is marketing (consent is asked) or transactional (the law lets it skip marketing consent). */
export type Kind = 'marketing' | 'transactional';

/** Where a person's time zone came from (Q8): their file or event, a US area code, or the business's own. */
export const ZONE_FROMS = ['file', 'area-code', 'business'] as const;

/** How many people one check may name, so a single call stays small. */
export const MAX_PEOPLE = 1000;

/** The words that say why: the key each reason is written under in the catalog (`flows.gate.reason.<code>`). */
export const REASONS = [
  // Consent: a yes, a transactional message that needs none, a no, no answer (about the channel or a
  // topic), a stop, nobody by that ID, and contacts missing so nothing could be checked.
  'consentAgreed',
  'consentTopicAgreed',
  'consentTransactional',
  // A stop, for a receipt, sign-in code or password reset: by email it ends marketing only and the
  // message still goes; for texts a STOP ends every text, so it is skipped.
  'consentTransactionalAfterStop',
  'consentStoppedText',
  'consentNotAgreed',
  'consentUnknown',
  'consentTopicNotAgreed',
  'consentTopicUnknown',
  'consentStopped',
  'consentNobody',
  'consentUnchecked',
  // The words a message must carry: the link or STOP line is there, none is needed, it was marketing
  // in disguise, or it is missing.
  'contentUnsubscribe',
  'contentStop',
  'contentTransactional',
  'contentDisguised',
  'contentNoUnsubscribe',
  'contentNoStop',
  // Quiet hours: it is not quiet, it is and the send waits for 8 am, or the message is not held by them.
  'quietClear',
  'quietOver',
  'quietTransactional',
  // The cost (C-062): within the balance, held while it waits, free, not metered, short of the
  // balance, the balance at zero, no price yet, the balance could not be asked, and what a send
  // added to the account's running total.
  'costWithin',
  'costHeld',
  'costFree',
  'costNotMetered',
  'costShort',
  'costZero',
  'costNoPrice',
  'costUnchecked',
  'costTaken',
  // A send that added nothing to the running total (free, or nothing to take from): kept all the same,
  // because fatigue counts what went out (C-063).
  'costSent',
  // Fatigue (C-063): under the limit, or at it (skipped this time).
  'fatigueClear',
  'fatigueAtLimit',
  // Spam signals (C-063): none, or what looks like spam, each said in the sentence.
  'spamClear',
  'spamFound',
  // The postal address in marketing email (C-063): it is saved and goes in the footer, or it is not yet.
  'postalSaved',
  'postalMissing',
  // A new workspace's daily limit (C-096): said only when it holds an email, which waits for room.
  'dailyAtLimit',
] as const;
export type Reason = (typeof REASONS)[number];

/** The sentence key for a reason. */
export const reasonKey = (reason: Reason) => `flows.gate.reason.${reason}`;
