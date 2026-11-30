import { defineEntity, type InferEntity, p, primaryId } from '@buffcore/db';
import { PAUSE_DEFAULT } from './update-vocabulary.ts';

/**
 * How a sent update did (C-016): one row for each update, rolled up from `channels`' message status each time it is
 * read (`updatedAt` says when). `sent` is the emails that went; the rest are counts of them, never names. An opened
 * or clicked email was delivered, so `delivered` counts them too. `replied` counts the people who wrote back to the
 * line after it went; reading what they wrote comes with the inbox.
 */
export const UpdateResultEntity = defineEntity({
  name: 'FlowsUpdateResult',
  tableName: 'flows_update_result',
  properties: {
    id: primaryId(),
    accountId: p.uuid().index(),
    updateId: p.uuid().index(),
    sent: p.integer().default(0),
    delivered: p.integer().default(0),
    opened: p.integer().default(0),
    clicked: p.integer().default(0),
    bounced: p.integer().default(0),
    complained: p.integer().default(0),
    replied: p.integer().default(0),
    updatedAt: p.datetime(),
  },
  uniques: [{ name: 'flows_update_result_update_id_unique', properties: ['updateId'] }],
});

/**
 * The pause rule for one workspace (C-016): the threshold on bounces and complaints (more than `bouncedN` in
 * `bouncedPer` sent, or `complaintsN` in `complaintsPer`), and whether sending is paused now, since when, because of
 * which update and with what numbers. `resumedFor` is the update she resumed after: its numbers do not pause
 * sending a second time.
 */
export const SendPauseEntity = defineEntity({
  name: 'FlowsSendPause',
  tableName: 'flows_send_pause',
  properties: {
    id: primaryId(),
    accountId: p.uuid().index(),
    bouncedN: p.integer().default(PAUSE_DEFAULT.bouncedN),
    bouncedPer: p.integer().default(PAUSE_DEFAULT.bouncedPer),
    complaintsN: p.integer().default(PAUSE_DEFAULT.complaintsN),
    complaintsPer: p.integer().default(PAUSE_DEFAULT.complaintsPer),
    pausedAt: p.datetime().nullable(),
    pausedBy: p.uuid().nullable(),
    reason: p.json<{ sent: number; bounced: number; complained: number }>().nullable(),
    resumedFor: p.uuid().nullable(),
    resumedAt: p.datetime().nullable(),
    /**
     * C-130's own columns, named apart from the rule's so neither means two things: who holds the pause (`rule`, which
     * its members lift on Results, or `reach`, which only an Owner in the console lifts), the operator who paused it,
     * and their words, for Reach's staff only and never shown to the team.
     */
    heldBy: p.enum(['rule', 'reach']).default('rule'),
    operatorId: p.uuid().nullable(),
    staffReason: p.text().nullable(),
  },
  uniques: [{ name: 'flows_send_pause_account_id_unique', properties: ['accountId'] }],
});

export type UpdateResult = InferEntity<typeof UpdateResultEntity>;
export type SendPause = InferEntity<typeof SendPauseEntity>;
