import { handle } from '@buffcore/server';
import { countThreads } from './count-contract.ts';
import { ThreadEntity } from './entity.ts';
import { callerOf } from './roles.ts';

export const countRoutes = [
  handle(countThreads, async (_request, ctx) => ({
    total: await ctx.em.count(ThreadEntity, { accountId: (await callerOf(ctx)).accountId }),
  })),
];
