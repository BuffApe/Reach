/**
 * The prepaid balance's fixed words and numbers (C-012). Amounts are whole cents; the brief's
 * decisions (Q1, Q2) are the constants, so a change to one is a change here and nowhere else.
 */

/**
 * How an entry moves the balance. A credit, a reversal and a release add; a draw, a hold and a refund
 * (money given back to a card, C-129) take; `free` costs nothing and says so. The balance is the sum
 * of what every entry moved.
 */
export const ENTRY_KINDS = [
  'credit',
  'draw',
  'reversal',
  'hold',
  'release',
  'free',
  'refund',
] as const;
export type EntryKind = (typeof ENTRY_KINDS)[number];

/** What an entry was for; each has its words in the app's catalog (`app.balance.what.<what>`). */
export const WHATS = [
  'starter',
  'site',
  'firstEmail',
  'ownSend',
  'update',
  'topup',
  'ai',
  'refund',
] as const;
export type What = (typeof WHATS)[number];

/**
 * The AI's sorts and drafts cost fractions of a cent, in millionths of a dollar (C-022). They are added
 * up for each workspace, and each time the total reaches a whole cent, one cent is drawn (what `ai`).
 */
export const MICROS_PER_CENT = 10_000;

/** What a new workspace starts with (Q1): $2.00. Fake money in development. */
export const STARTER_CREDIT_CENTS = 200;

/** The smallest and the largest top-up (Q1: $10 at least, no monthly fee). */
export const MIN_TOPUP_CENTS = 1_000;
export const MAX_TOPUP_CENTS = 100_000;

/** The amounts the app offers to add; the first is the minimum. Any amount between the two is accepted. */
export const TOPUP_AMOUNTS: readonly number[] = [1_000, 2_000, 5_000, 10_000];

/**
 * One one-off plan in BuffCore's `payments` for each amount the app offers (C-094): its Stripe price's
 * lookup key, the same in test mode and live, so the setting works in both. A price is made in Stripe
 * for each, a fixed US-dollar amount with that key.
 */
export const TOPUP_PLANS: Readonly<Record<number, string>> = {
  1000: 'topup-10',
  2000: 'topup-20',
  5000: 'topup-50',
  10000: 'topup-100',
};

/** The kind `payments` gives a paid line of a top-up plan, so a line of anything else adds no money. */
export const TOPUP_LINE_TYPE = 'topup';

/** Under this the balance says it is running low; at zero sending stops. */
export const LOW_CENTS = 100;

/** How many sends to her own address, after the first email, need no balance (Q1). */
export const FREE_OWN_SENDS = 5;

/** What the topup extension is told a top-up is for, and finds it again by. */
export const TOPUP_REFERENCE = 'reach.topup';

/** How the balance is: fine, low (a heads-up), or zero (a clear stop). */
export type Level = 'ok' | 'low' | 'zero';

/** The low-balance rule: a heads-up under a dollar, a clear stop at zero. */
export const levelOf = (cents: number): Level =>
  cents <= 0 ? 'zero' : cents < LOW_CENTS ? 'low' : 'ok';
