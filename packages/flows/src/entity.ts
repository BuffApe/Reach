import { defineEntity, type InferEntity, p, primaryId } from '@buffcore/db';
import { CHECKS, REASONS, RESULTS } from './vocabulary.ts';

/**
 * One thing the gate decided about one person for one message: which check, what it said, and why
 * (a reason code, with the few words that fill its sentence). Append-only: asking again writes new
 * rows, so a send can always say why it was or was not sent. It holds no one's words, only IDs and codes.
 */
export const GateDecisionEntity = defineEntity({
  name: 'FlowsGateDecision',
  tableName: 'flows_gate_decision',
  properties: {
    id: primaryId(),
    accountId: p.uuid().index(),
    /** What the sending part calls the message, so its decisions can be found again. */
    messageRef: p.text().index(),
    contactId: p.uuid().index(),
    checkName: p.enum(CHECKS),
    result: p.enum(RESULTS),
    reason: p.enum(REASONS),
    /** What fills the reason's sentence (a channel, a topic, a zone, a time): data, never a sentence. */
    detail: p.json<Record<string, string>>(),
    at: p.datetime(),
  },
});

export type GateDecision = InferEntity<typeof GateDecisionEntity>;

/**
 * The business's postal address (C-063): one row for each account, as the owner typed it. A marketing
 * email goes only once it is saved, and it ends every email the gate lets through.
 */
export const PostalAddressEntity = defineEntity({
  name: 'FlowsPostalAddress',
  tableName: 'flows_postal_address',
  properties: {
    id: primaryId(),
    accountId: p.uuid().unique(),
    address: p.text(),
    updatedAt: p.datetime(),
  },
});

export type PostalAddress = InferEntity<typeof PostalAddressEntity>;

/** The owner's weekly marketing-email limit (C-082), one row per account after it is set. */
export const WeeklyLimitEntity = defineEntity({
  name: 'FlowsWeeklyLimit',
  tableName: 'flows_weekly_limit',
  properties: {
    id: primaryId(),
    accountId: p.uuid().unique(),
    weeklyLimit: p.integer(),
    updatedAt: p.datetime(),
  },
});
