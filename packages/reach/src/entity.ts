import { defineEntity, markSensitive, p, primaryId } from '@buffcore/db';
import { ENTRY_KINDS, WHATS } from './balance-words.ts';
/** Where a profile came from: her website, or her three answers. */
export type Source = 'website' | 'questions';

/**
 * What Reach understood about a workspace's business (C-002): one row per workspace, made by the
 * website read or by the three questions, and changed in place by the person. The read's cost is
 * kept here in cents (the AI's cost plus the 20% added), drawn from the $2.00 starter credit.
 */
export const SiteProfileEntity = defineEntity({
  name: 'ReachSiteProfile',
  tableName: 'reach_site_profile',
  properties: {
    id: primaryId(),
    accountId: p.uuid().unique(),
    businessName: p.text(),
    line: p.text(),
    tone: p.text(),
    questions: p.json(),
    source: p.enum(['website', 'questions']),
    edited: p.boolean().default(false),
    readCostCents: p.integer().default(0),
    /** When what was read moved into `knowledge` as its first documents (C-030): once, never again. */
    knowledgeMovedAt: p.datetime().nullable(),
  },
});
markSensitive('ReachSiteProfile', {
  businessName: 'content',
  line: 'content',
  tone: 'content',
  questions: 'content',
});

/**
 * The welcome email Reach drafted for a workspace to send to its own owner (C-004): one row per
 * workspace. `messageId` (channels' message) and `sentAt` are set only once it was sent; a draft
 * not yet sent is thrown away when the profile it came from changes.
 */
export const FirstEmailEntity = defineEntity({
  name: 'ReachFirstEmail',
  tableName: 'reach_first_email',
  properties: {
    id: primaryId(),
    accountId: p.uuid().unique(),
    subject: p.text(),
    draft: p.text(),
    messageId: p.uuid().nullable(),
    sentAt: p.datetime().nullable(),
  },
});
markSensitive('ReachFirstEmail', { subject: 'content', draft: 'content' });

/**
 * One line of a workspace's prepaid balance (C-012), append-only: nothing is ever changed or
 * deleted, a mistake is answered by another entry. `amountCents` is signed (what it moved) and the
 * balance is their sum. `reference` says what it belongs to (a checkout, a hold, a send), and with
 * the kind it is unique, so asking twice for the same thing writes it once.
 */
export const BalanceEntryEntity = defineEntity({
  name: 'ReachBalanceEntry',
  tableName: 'reach_balance_entry',
  uniques: [
    {
      name: 'reach_balance_entry_account_id_kind_reference_unique',
      properties: ['accountId', 'kind', 'reference'],
    },
  ],
  properties: {
    id: primaryId(),
    accountId: p.uuid().index(),
    kind: p.enum(ENTRY_KINDS),
    what: p.enum(WHATS),
    amountCents: p.integer(),
    reference: p.text(),
    createdAt: p.datetime().onCreate(() => new Date()),
  },
});

/** Who asked for a refund: staff in Reach, Stripe's Dashboard, or the owner's bank winning a dispute. */
export const REFUND_SOURCES = ['reach', 'stripe', 'dispute'] as const;
/**
 * How a refund stands: waiting on Stripe, gone back, or gone and then failed. One Stripe refuses is
 * not kept: it changed nothing, so nothing of it stays held.
 */
export const REFUND_STATES = ['waiting', 'went', 'failed'] as const;

/**
 * One press of "Refund" on a top-up (C-129), or a refund that came from outside Reach. `topup` is
 * what the top-up's credit is kept by in the ledger (`line:<lineId>`), `pressKey` is the one key of
 * the press (a retry is the same press, so it can't go twice) and `cents` is what it asked to give
 * back. `takenCents` is what really left the balance, never more than it held. A press that Stripe
 * hasn't answered is `waiting`, and its cents are held from every other refund of the workspace.
 */
export const RefundEntity = defineEntity({
  name: 'ReachRefund',
  tableName: 'reach_refund',
  uniques: [
    {
      name: 'reach_refund_account_id_topup_press_key_unique',
      properties: ['accountId', 'topup', 'pressKey'],
    },
  ],
  properties: {
    id: primaryId(),
    accountId: p.uuid().index(),
    topup: p.text().index(),
    pressKey: p.text(),
    cents: p.integer(),
    takenCents: p.integer().default(0),
    source: p.enum(REFUND_SOURCES),
    state: p.enum(REFUND_STATES).default('waiting'),
    /** The staff member's name, as it was; none for Stripe's Dashboard and a lost dispute. */
    byName: p.text().nullable(),
    /** What staff said it was for; the audit's own words, never shown to the owner. */
    reason: p.text().default(''),
    /** Stripe's own event has said it too: the refund is settled and nothing waits on it. */
    confirmed: p.boolean().default(false),
    createdAt: p.datetime().onCreate(() => new Date()),
    settledAt: p.datetime().nullable(),
    failedAt: p.datetime().nullable(),
  },
});
markSensitive('ReachRefund', { reason: 'content' });

/**
 * What one sort or draft of the AI cost a workspace (C-022), in millionths of a dollar, kept once for each
 * `reference` (the row that was written). Their sum, less the whole cents already drawn (what `ai`),
 * is what is carried toward the next cent: nothing is rounded up and nothing is lost.
 */
export const AiCostEntity = defineEntity({
  name: 'ReachAiCost',
  tableName: 'reach_ai_cost',
  uniques: [
    { name: 'reach_ai_cost_account_id_reference_unique', properties: ['accountId', 'reference'] },
  ],
  properties: {
    id: primaryId(),
    accountId: p.uuid().index(),
    reference: p.text(),
    micros: p.integer(),
    createdAt: p.datetime().onCreate(() => new Date()),
  },
});

/** A row as the contract shows it. */
export function toSiteProfile(row: {
  businessName: string;
  line: string;
  tone: string;
  questions: unknown;
  source: Source;
  edited: boolean;
  readCostCents: number;
}) {
  return {
    businessName: row.businessName,
    line: row.line,
    tone: row.tone,
    questions: row.questions as string[],
    source: row.source,
    edited: row.edited,
    readCostCents: row.readCostCents,
  };
}
