/** The words an update is made of (C-013): where it stands, when it goes, and its limits. */

/**
 * Where an update stands. It is a draft until she approves it (C-015): then scheduled, and what it is
 * while it goes out (sending, or trying again while the provider is down) is told from its copies, never
 * kept. Held whole for the balance, undone, or sent are kept.
 */
export const UPDATE_STATUSES = [
  'draft',
  'scheduled',
  'undone',
  'sending',
  'retrying',
  'held',
  'sent',
] as const;
export type UpdateStatus = (typeof UPDATE_STATUSES)[number];

/** When it goes: tomorrow at ten in each person's zone, or right now. */
export const WHEN_KINDS = ['later', 'now'] as const;
export type WhenKind = (typeof WHEN_KINDS)[number];

/** Tomorrow's send time, on the clock of each person (Q8). */
export const SEND_AT = '10:00';

/** What she types and pastes, and what the draft may be. */
export const INTENT_MAX = 500;
export const NOTE_MAX = 5_000;
export const SUBJECT_MAX = 300;
export const BODY_MAX = 20_000;

/** The people an update names, one page of `contacts`: the first few on the screen, the rest behind "and N more". */
export const NAMED_MAX = 100;
/** The first names on the draft's "Who gets it" row. */
export const NAMED_ON_DRAFT = 3;
/** The most people one update's audience is asked for, so counting stays small. */
export const AUDIENCE_MAX = 5_000;
/** How many people `contacts` answers in one page. */
export const AUDIENCE_PAGE = 100;

/** The recent updates the entry lists. */
export const RECENT_UPDATES = 20;

/** What the entry's filter is made of by default: her beta users, and the topic of product updates. */
export const DEFAULT_TAG = 'beta user';
export const DEFAULT_TOPIC = 'updates';

/**
 * The most of her people who may not have agreed before an update is not sent at all: a quarter. It is the
 * card's own rule for a broadcast (C-014), asked of the counts `contacts` gives, never of a list.
 */
export const TOO_MANY_SHARE = 0.25;

/**
 * Where one person's copy stands: waiting for its time, trying again while the provider is down, gone, skipped (a
 * check said not to, or there was no address), given up after a day of trying, or stopped by Undo.
 */
export const DELIVERY_STATUSES = [
  'scheduled',
  'retrying',
  'sent',
  'skipped',
  'failed',
  'undone',
] as const;
export type DeliveryStatus = (typeof DELIVERY_STATUSES)[number];

/** The statuses that still have something to do: the update is not finished while one of these is left. */
export const PENDING = ['scheduled', 'retrying'] as const;

/**
 * While the provider is down a copy waits and tries again: these many minutes after each failed try, the last
 * one for every try after. It stops trying a day after the first failure (`GIVE_UP_HOURS`).
 */
export const RETRY_MINUTES = [5, 15, 60, 180, 360] as const;
export const GIVE_UP_HOURS = 24;

/** The job that closes an update when its last copy is done: it settles the money and says it is sent. */
export const FINISH_JOB = 'flows.update_finish';

/**
 * What became of one sent email, from `channels`' message status (C-016). An opened or clicked email was delivered
 * too. `channels` says `delivered`, `bounced` and `complained` today; `opened` and `clicked` are counted the day a
 * provider reports them.
 */
export const OUTCOMES = ['delivered', 'opened', 'clicked', 'bounced', 'complained'] as const;
export type Outcome = (typeof OUTCOMES)[number];

/** Results are read from `channels` again when they are older than this (opens and clicks keep coming in for days). */
export const RESULTS_FRESH_MINUTES = 5;
/** How far back Home looks for an update whose numbers may have crossed the pause rule, and how many it looks at. */
export const RESULTS_DAYS = 7;
export const RESULTS_WATCHED = 5;
/** A page of messages from `channels`, and the most pages one read goes through (an audience is capped at 5,000). */
export const MESSAGE_PAGE = 100;
export const MESSAGE_PAGES = 60;
/** The people a results list names; the rest are counted. */
export const RESULT_NAMES = 100;
/** How long Home keeps saying an update could not go out because the provider stayed down. */
export const GAVE_UP_DAYS = 3;

/**
 * The pause rule's start: sending stops when more than 5 in 100 bounced, or more than 1 in 1,000 marked it as
 * spam, once at least `PAUSE_MIN_SENT` went (a few bounces in a handful of emails prove nothing). Each workspace
 * has its own copy of these numbers (`flows_send_pause`), which a later setting may change.
 */
export const PAUSE_DEFAULT = {
  bouncedN: 5,
  bouncedPer: 100,
  complaintsN: 1,
  complaintsPer: 1000,
} as const;
export const PAUSE_MIN_SENT = 50;
/** While sending is paused, a copy or a marketing flow's step waits and looks again this often. */
export const PAUSE_RECHECK_MINUTES = 15;
