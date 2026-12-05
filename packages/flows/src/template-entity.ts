import { defineEntity, type InferEntity, p, primaryId } from '@buffcore/db';
import { PURPOSES } from './template-vocabulary.ts';
import { CHANNELS } from './vocabulary.ts';

/**
 * A template: what a message says, for one purpose and channel. Its words live in versions, and
 * `currentVersion` is the one a flow uses (the owner chooses it, and can go back to an earlier one).
 * `lineId` is the line the owner chose to send it from; none means the workspace's own line for the channel.
 */
export const TemplateEntity = defineEntity({
  name: 'FlowsTemplate',
  tableName: 'flows_template',
  properties: {
    id: primaryId(),
    accountId: p.uuid().index(),
    purpose: p.enum(PURPOSES),
    channel: p.enum(CHANNELS),
    name: p.text(),
    lineId: p.uuid().nullable(),
    currentVersion: p.integer(),
    createdAt: p.datetime(),
  },
});

/**
 * One saved version of a template: each save is a new one, numbered from 1, and never changed after.
 * `variables` are the names its words use; `fallbacks` is the owner's word for each variable that may
 * have no value (C-135), by its name as written; a variable with none holds a send that has no value.
 */
export const TemplateVersionEntity = defineEntity({
  name: 'FlowsTemplateVersion',
  tableName: 'flows_template_version',
  properties: {
    id: primaryId(),
    accountId: p.uuid().index(),
    templateId: p.uuid().index(),
    number: p.integer(),
    subject: p.text(),
    body: p.text(),
    variables: p.json<string[]>(),
    fallbacks: p.json<Record<string, string>>(),
    at: p.datetime(),
  },
  uniques: [
    {
      name: 'flows_template_version_template_id_number_unique',
      properties: ['templateId', 'number'],
    },
  ],
});

export type Template = InferEntity<typeof TemplateEntity>;
export type TemplateVersion = InferEntity<typeof TemplateVersionEntity>;
