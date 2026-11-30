/**
 * The business's sample facts, in one place (J2, C-012 to C-016, C-063, C-069), and the one model
 * every screen reads: her people (`roster.ts`), every email that went or will go (`sends.ts`) and
 * the balance history computed from them (`ledger.ts`). The store and every scene read these, so a
 * number reads the same on every screen. Cents, never real.
 */
import { peopleNow } from '../people-now.ts';
import { sampleFlows } from './flows.ts';
import { NOW, SENDS_CENTS, SENDS_MILLI, SHORT_LEFT, UPDATE_TAKEN } from './ledger.ts';
import { siteReadCostCents, starterBalanceCents } from './maya.ts';
import { sheet } from './people.ts';
import { countsOf, everyone } from './roster.ts';
import { askSend, sendOf, updateOf, updateSend } from './sends.ts';
import { DEFAULT_LIMIT, LIMITS } from './topics.ts';
import { costCents, DRAFT_CENTS, exactCents, results, takenCents, UPDATED_AT } from './update.ts';

export { SENDS_CENTS, SENDS_MILLI, sendEntries, UPDATE_TAKEN } from './ledger.ts';
export { agreesTo, askable, byName, countsOf, everyone, from } from './roster.ts';
export {
  allSends,
  askSend,
  lastSent,
  namesOf,
  sendOf,
  sendsSoFar,
  sentBy,
  skippedNames,
  updateSend,
} from './sends.ts';
export { costCents, DEFAULT_LIMIT, DRAFT_CENTS, exactCents, LIMITS, takenCents, UPDATED_AT };

/** English dollars, for the scenes' sample text; the app formats with her locale. */
export const usd = (cents: number): string =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(cents / 100);

/** Dollars with the digits a fraction of a cent needs ("$0.0015"), in a locale. */
export const fine = (cents: number, locale = 'en-US'): string =>
  new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  }).format(cents / 100);

/** One email costs a little over a hundredth of a cent: about $0.0001. */
export const PER_EMAIL_CENTS = exactCents(1);
export const perEmail = (locale: string): string => fine(PER_EMAIL_CENTS, locale);

/** The balance before she drafts (after the site read and the cents her emails so far reached),
 * after the draft is written, and after the update goes. */
export const BALANCE = starterBalanceCents - siteReadCostCents - SENDS_CENTS;
export const AFTER_DRAFT = BALANCE - DRAFT_CENTS;

/** Her people, counted from the list: who agreed to email, who hasn't answered, who asked us to stop. */
const email = countsOf(everyone, 'email');
export const PEOPLE = {
  total: everyone.length,
  agreed: email.agreed,
  skipped: everyone.length - email.agreed,
  unanswered: email.unknown,
  stopped: email.stopped,
};

/**
 * The update's audience: her beta users (her file's and her app's signups). Of them, who agreed
 * to product updates, and who is skipped: those who haven't answered and those who asked us to stop.
 * New Stripe customers aren't beta users, so they aren't in it at all.
 */
const skippedPeople = everyone.filter((p) => updateSend.skipped.includes(p.id));
export const UPDATE = {
  audience: updateSend.to.length + updateSend.skipped.length,
  agreed: updateSend.to.length,
  skipped: updateSend.skipped.length,
  unanswered: skippedPeople.filter((p) => p.consent.email.state === 'unknown').length,
  stopped: skippedPeople.filter((p) => p.consent.email.state === 'stopped').length,
};

/** After the consent ask goes now: what its emails reached in her running total. */
export const AFTER_ASK = BALANCE - takenCents(SENDS_MILLI, askSend.to.length);

/** What the card shows before the update goes (the most it can take), and what it takes. */
export const SEND_CENTS = costCents(updateSend.to.length);
export const AFTER_SEND = AFTER_DRAFT - UPDATE_TAKEN;

/**
 * A month on, when money runs short (`ledger.ts`): the card's balance after the draft, too little
 * to send; and the held card's, after codes overnight took all but a cent under what it needs.
 */
export const SHORT_CARD = SHORT_LEFT.short - DRAFT_CENTS;
export const HELD_CARD = SEND_CENTS - 1;

/**
 * Her beta file brought in without its Newsletter column, before anything went: only her app's
 * signups say they agreed, so nothing goes, nothing is taken, and the balance is after the draft.
 */
const noColumnList = peopleNow({
  imports: [
    { source: 'events', file: null, consentColumn: true, yes: false },
    { source: 'spreadsheet', file: sheet.file, consentColumn: false, yes: false },
  ],
  stops: [],
});
const noColumn = updateOf(noColumnList, NOW);
const noColumnSkipped = noColumnList.filter((p) => noColumn.skipped.includes(p.id));
export const TOO_MANY = {
  audience: noColumn.to.length + noColumn.skipped.length,
  agreed: noColumn.to.length,
  skipped: noColumn.skipped.length,
  stopped: noColumnSkipped.filter((p) => p.consent.email.state === 'stopped').length,
  balance: starterBalanceCents - siteReadCostCents - DRAFT_CENTS,
};

/** When her workspace was made: nothing is sent before it. */
export const WORKSPACE_START = '2026-11-14T13:50:00Z';

/** Receipts she has sent since then. */
export const RECEIPTS_SENT = sendOf('receipt')?.to.length ?? 0;

/** Under a cent so far, in English for the scenes: "less than $0.01". */
export const UNDER_CENT = `less than ${usd(1)}`;

/** What `n` emails sent so far come to, in English for the scenes: a fraction, in the running total. */
export const spentWords = (n: number): string =>
  `about ${fine(exactCents(n))}, in your running total`;

/** The most `n` more emails can take, in English for the scenes. */
export const costWords = (n: number): string => `at most ${usd(costCents(n))}`;
/** The same, on a row of its own: "At most $0.01". */
export const costRow = (n: number): string => `At most ${usd(costCents(n))}`;

/** Where her running total stands now, for the scenes: what the next emails add to. */
export const RUNNING = SENDS_MILLI;

/** People who already got this many emails in a week, at the limit used by the fatigue state. */
export const FATIGUE_LIMIT = 3;

/** Her marketing flows that are on, by name, in English: what waits while updates can't go. */
const waiting = sampleFlows()
  .filter((f) => f.topic !== null && f.status !== 'off')
  .map((f) => `"${f.name}"`);
export const WAITING_FLOWS = `your flows ${new Intl.ListFormat('en-US', { style: 'long', type: 'conjunction' }).format(waiting)}`;

/** The update's results: what Reach holds for each, and who is named under each count. */
export const RESULTS = { ...results, updatedAt: UPDATED_AT };
