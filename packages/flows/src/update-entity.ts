import { defineEntity, type InferEntity, p, primaryId } from '@buffcore/db';
import type { InvestorEdition } from './once-vocabulary.ts';
import { UPDATE_STATUSES, WHEN_KINDS } from './update-vocabulary.ts';
import { CHANNELS } from './vocabulary.ts';

/**
 * An update: what she wanted to tell people, and the draft written from it. It is a broadcast, which is a
 * flow (`flowId`, source `update`): the audience and time are the flow's trigger and the draft is its send
 * step, kept in step here. `lineId` is one of the workspace's own lines (asked of `channels`), `topic` one of
 * its own topics (asked of `contacts`) and `templateId` one of its own newsletter or updates templates.
 * `note` is the release note she pasted, her own words.
 */
export const UpdateEntity = defineEntity({
  name: 'FlowsUpdate',
  tableName: 'flows_update',
  properties: {
    id: primaryId(),
    accountId: p.uuid().index(),
    playbook: p.text().nullable(),
    investor: p.json<InvestorEdition>().nullable(),
    intent: p.text(),
    note: p.text().default(''),
    subject: p.text(),
    body: p.text(),
    lineId: p.uuid().nullable(),
    channel: p.enum(CHANNELS),
    topic: p.text(),
    whenKind: p.enum(WHEN_KINDS),
    templateId: p.uuid().nullable(),
    flowId: p.uuid().index().nullable(),
    /**
     * The reference its money is held under, and the round its runs belong to: new each time she approves it, so
     * an Undo and a second Send are two holds and two sets of runs, never one reused.
     */
    holdRef: p.text().nullable(),
    status: p.enum(UPDATE_STATUSES),
    createdAt: p.datetime(),
  },
});

/**
 * Who an update goes to, as a filter and a topic, never a list: `filter` is what `contacts.audience` is
 * asked with (a tag), and the counts are what it answered when it was last asked (the card asks again).
 * `zones` says where the time zones of the people it reaches came from (Q8).
 */
export const UpdateAudienceEntity = defineEntity({
  name: 'FlowsUpdateAudience',
  tableName: 'flows_update_audience',
  properties: {
    id: primaryId(),
    accountId: p.uuid().index(),
    updateId: p.uuid().index(),
    filter: p.json<{ tag?: string }>(),
    topic: p.text(),
    total: p.integer(),
    agreed: p.integer(),
    zones: p.json<{ file: number; area: number; business: number }>(),
    /** The zones those people are in, to work out when tomorrow at ten starts and ends. */
    zoneNames: p.json<string[]>(),
    countedAt: p.datetime(),
  },
  uniques: [{ name: 'flows_update_audience_update_id_unique', properties: ['updateId'] }],
});

export type UpdateRow = InferEntity<typeof UpdateEntity>;
export type UpdateAudience = InferEntity<typeof UpdateAudienceEntity>;
