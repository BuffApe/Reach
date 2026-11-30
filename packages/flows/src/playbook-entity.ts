import { defineEntity, type InferEntity, p, primaryId } from '@buffcore/db';
import { AUDIENCES, type PlaybookSettings, type SpecStep } from './playbook-vocabulary.ts';

/**
 * A ready-made playbook (C-033): its key, who it is for, whether it is a starter, its place in the list,
 * and its recipe. The same rows for every workspace; a workspace's own copy is a flow (`flows_flow.playbook`).
 */
export const PlaybookTemplateEntity = defineEntity({
  name: 'FlowsPlaybookTemplate',
  tableName: 'flows_playbook_template',
  properties: {
    id: primaryId(),
    key: p.text(),
    audience: p.enum(AUDIENCES),
    starter: p.boolean().default(false),
    position: p.integer(),
    steps: p.json<SpecStep[]>(),
    settings: p.json<PlaybookSettings>(),
  },
  uniques: [{ name: 'flows_playbook_template_key_unique', properties: ['key'] }],
});

export type PlaybookTemplate = InferEntity<typeof PlaybookTemplateEntity>;
