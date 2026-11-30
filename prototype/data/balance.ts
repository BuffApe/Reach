/**
 * The prepaid balance's sample data (C-012): the decisions of the brief as numbers, and the draws.
 * Made up, never real money. Amounts are cents; `ape prototype data` reads this.
 */

/** What each entry in the ledger was for, in the catalog's words (`app.balance.what.<what>`). */
export type What = 'starter' | 'site' | 'firstEmail' | 'update' | 'topup' | 'sends' | 'draft';

export interface Entry {
  id: string;
  /** A credit adds, a draw spends, `free` costs nothing (and says so). */
  kind: 'credit' | 'draw' | 'free';
  what: What;
  /** Always positive; the kind says which way it went. Zero for `free`. */
  cents: number;
  at: string;
  /**
   * Emails (a flow, codes, an update, the ask): who sent them and how many. `cents` is the whole
   * cents the running total of all her emails reached on this line, which can be zero.
   */
  sends?: { name: string; sent: number };
}

/** The $2.00 starter credit: fake money in development (Q1). */
export const starterEntry: Entry = {
  id: 'e-starter',
  kind: 'credit',
  what: 'starter',
  cents: 200,
  at: '2026-11-14T13:50:00Z',
};

/** What reading her website drew, covered by the credit (Q1, Q2). */
export const siteEntry: Entry = {
  id: 'e-site',
  kind: 'draw',
  what: 'site',
  cents: 1,
  at: '2026-11-14T13:58:00Z',
};

/** The first email to herself needs no balance (Q1). */
export const firstEmailEntry: Entry = {
  id: 'e-first-email',
  kind: 'free',
  what: 'firstEmail',
  cents: 0,
  at: '2026-11-14T14:02:00Z',
};

/** The amounts she can add, in cents. The minimum is $10 (Q1); no monthly fee. */
export const amounts: readonly number[] = [1000, 2000, 5000, 10000];
export const minimumCents = 1000;
/** What she picks when she adds money in the journeys: $20. */
export const CHOSEN = 2000;

/** Under this, home and the balance say it is running low. At zero, sending stops. */
export const lowCents = 100;

/** The provider's cost plus 20%, on everything metered (Q2, Q19). */
export const markupPercent = 20;
