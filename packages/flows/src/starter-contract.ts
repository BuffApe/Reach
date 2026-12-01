import { route } from '@buffcore/contracts';
import { z } from 'zod';
import { MAX_LIMIT } from './vocabulary.ts';

export { QUIET_FROM_HOUR, QUIET_UNTIL_HOUR, WEEKLY_LIMIT_CHOICES } from './vocabulary.ts';

const limit = z.number().int().min(1).max(MAX_LIMIT);
const count = z.number().int().nonnegative();
const limits = z.object({ limit, atLimit: count });

export const getStarterCheck = route({
  method: 'GET',
  path: '/v1/ext/flows/starter-check',
  response: z.object({ checked: count, skipped: count, held: count, limit }),
  name: 'get_starter_check',
  description:
    'Read Check before send’s email counts, missing-word holds and weekly limit for this workspace.',
  mcp: true,
});

export const getWeeklyLimit = route({
  method: 'GET',
  path: '/v1/ext/flows/weekly-limit',
  response: limits,
  name: 'get_weekly_limit',
  description:
    'Read the workspace’s weekly marketing-email limit and how many people have reached it.',
  mcp: true,
});

export const setWeeklyLimit = route({
  method: 'PUT',
  path: '/v1/ext/flows/weekly-limit',
  body: z.object({ limit }),
  response: limits,
  name: 'set_weekly_limit',
  description:
    'Save the weekly marketing-email limit for the workspace. Only the owner may change it.',
  closedBecause: 'Only the workspace owner changes this in the app',
});
