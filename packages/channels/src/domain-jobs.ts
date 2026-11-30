import { enqueue, type JobDef } from '@buffcore/server';
import { recheckDomain } from './domain-check.ts';
import { DomainEntity } from './entity.ts';

export const checkReadyDomain: JobDef = {
  name: 'channels.check_ready_domain',
  async run(id, ctx) {
    if (typeof id !== 'string') return;
    const domain = await ctx.em.findOne(DomainEntity, { id, status: 'ready' });
    if (domain) await recheckDomain(ctx, domain.accountId, id);
  },
};

/** Each check has its own retry so one DNS outage cannot roll back the other results. */
export const recheckReadyDomains: JobDef = {
  name: 'channels.recheck_ready_domains',
  every: '0 3 * * *',
  async run(_payload, ctx) {
    let cursor: string | undefined;
    do {
      const domains = await ctx.em.find(
        DomainEntity,
        { status: 'ready', ...(cursor ? { id: { $gt: cursor } } : {}) },
        { fields: ['id'], orderBy: { id: 'asc' }, limit: 100 },
      );
      for (const { id } of domains) {
        await enqueue(ctx, checkReadyDomain.name, id, { key: id });
      }
      cursor = domains.at(-1)?.id;
    } while (cursor);
  },
};
