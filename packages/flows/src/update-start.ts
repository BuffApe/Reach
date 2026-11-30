import { type Ctx, flushOrConflict } from '@buffcore/server';
import type { MarketingPlaybook } from './once-vocabulary.ts';
import type { Counted, Filter } from './update-audience.ts';
import {
  type UpdateAudience,
  UpdateAudienceEntity,
  UpdateEntity,
  type UpdateRow,
} from './update-entity.ts';
import { syncFlow } from './update-flow.ts';
import { DEFAULT_TOPIC } from './update-vocabulary.ts';

/** Keep the filter and its last counts with the draft. */
export function keepAudience(
  ctx: Ctx,
  update: UpdateRow,
  filter: Filter,
  counted: Counted,
  now: Date,
  kept?: UpdateAudience | null,
) {
  const values = {
    filter,
    topic: update.topic,
    total: counted.total,
    agreed: counted.agreed,
    zones: counted.zones,
    zoneNames: counted.zoneNames,
    countedAt: now,
  };
  if (kept) Object.assign(kept, values);
  else
    ctx.em.create(UpdateAudienceEntity, {
      accountId: update.accountId,
      updateId: update.id,
      ...values,
    });
}

export async function saveDraft(
  ctx: Ctx,
  accountId: string,
  input: {
    intent: string;
    note?: string;
    subject: string;
    body: string;
    templateId?: string;
    playbook?: MarketingPlaybook;
    lineId: string | null;
    filter: Filter;
    counted: Counted;
  },
  now: Date,
) {
  const { filter, counted, ...words } = input;
  const update = ctx.em.create(UpdateEntity, {
    accountId,
    ...words,
    topic: DEFAULT_TOPIC,
    channel: 'email',
    whenKind: 'later',
    status: 'draft',
    createdAt: now,
  });
  keepAudience(ctx, update, filter, counted, now);
  await syncFlow(ctx, update, now);
  await flushOrConflict(ctx.em);
  return update;
}
