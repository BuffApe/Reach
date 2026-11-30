/**
 * The AI's sort and drafts (C-022): the fixed options it may pick from, how sure it has to be, and the
 * words its rows use. A mail's own words never add an option: the sort picks from this list and nothing
 * else.
 */

/** What the sort may decide a mail is: these, and nothing else. */
export const SORT_KINDS = [
  'sales-lead',
  'billing',
  'support',
  'angry',
  'press',
  'candidate',
  'personal',
  'notification',
  'spam',
] as const;
export type SortKind = (typeof SORT_KINDS)[number];

/** Filed quietly: out of For me and Shared, into Done or Spam. Nobody answers these. */
export const FILED_KINDS: readonly SortKind[] = ['notification', 'spam'];

/**
 * What a sort says a person is to the business, when it is sure of it (C-115): a suggestion `contacts`
 * keeps for a member to take or turn down, never a kind it sets. A sort with no kind here suggests none.
 */
export const PERSON_KIND_OF: Readonly<
  Partial<Record<SortKind, 'candidate' | 'press' | 'personal'>>
> = { candidate: 'candidate', press: 'press', personal: 'personal' };

/** Below this (in percent) it is not sure, says so, and leaves the mail to the person. */
export const SURE_PERCENT = 60;
/** From this it is very sure; between the two, fairly sure. */
export const HIGH_PERCENT = 85;

export type Sure = 'high' | 'medium' | 'low';

/** How sure, in the three words the screens use. */
export const sureOf = (percent: number): Sure =>
  percent >= HIGH_PERCENT ? 'high' : percent >= SURE_PERCENT ? 'medium' : 'low';

/** How much the AI may do with a kind (C-075), as `knowledge` keeps it. */
export const DIAL_SETTINGS = ['off', 'suggest', 'ask', 'alone'] as const;
export type DialSetting = (typeof DIAL_SETTINGS)[number];

/** The flags the sort sets on any mail, whatever its kind: about the law, about a child. */
export type AiFlag = 'legal' | 'minor';

/** The dial a mail follows: its kind's, or a flag's (`minor`, then `legal`), which are locked. */
export const DIAL_KINDS = [...SORT_KINDS, 'legal', 'minor'] as const;
export type DialKind = (typeof DIAL_KINDS)[number];

/** The flag that governs a mail, if it has one: about a child comes first, then the law. */
export const flagOf = (row: { legal: boolean; minor: boolean }): AiFlag | null =>
  row.minor ? 'minor' : row.legal ? 'legal' : null;

/** The dial a sorted mail follows: its flag's when it has one, else its kind's. */
export const dialOf = (row: { chosen: SortKind; legal: boolean; minor: boolean }): DialKind =>
  flagOf(row) ?? row.chosen;

/** Her answer to "For you?" and "For Sam?": none yet, Yes, No, or "No, I'm on it". */
export const FOR_ANSWERS = ['open', 'yes', 'no', 'mine'] as const;
export type ForAnswer = (typeof FOR_ANSWERS)[number];

/** The job that sorts a message that came in, and drafts the reply when one is needed. */
export const AI_JOB = 'conversations.ai';

/** The two purposes, by kind of work, so a model can be chosen for each (C-090). */
export const DECIDE_PURPOSE = 'conversations.decide';
export const WRITE_PURPOSE = 'conversations.write_reply';

/** How much of a mail, and of a thread, the AI is given: enough to read, never a whole archive. */
export const MAIL_CHARS = 4_000;
export const THREAD_MESSAGES = 4;
/** Each message of a thread the draft reads is cut to this, so a draft stays under a cent. */
export const THREAD_CHARS = 2_000;
/** What the brain hands the draft: the best few matches, each short. */
export const KNOWN_ITEMS = 4;
export const KNOWN_CHARS = 1_200;

/**
 * What a sort and a draft each cost at most, in millionths of a dollar, with the 20% added (Q2): well
 * under a cent. BuffCore gives no public way to read a call's cost, so this is the ceiling, not the
 * measure (a test holds it against the pinned model's price); the real cost is in AI › Calls.
 */
export const SORT_COST_MICROS = 500;
export const DRAFT_COST_MICROS = 1_000;

/** The longest a draft may be, and the longest a "why" is kept. */
export const DRAFT_MAX = 4_000;
export const WHY_MAX = 300;
