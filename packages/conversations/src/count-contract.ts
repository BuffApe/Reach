import { route } from '@buffcore/contracts';
import { z } from 'zod';

const CLOSED = 'People and other packages use it; machines and the AI cannot call it';

/** How many conversations the workspace holds (C-042): Privacy says what a copy of it holds. */
export const countThreads = route({
  method: 'GET',
  path: '/v1/ext/conversations/count',
  response: z.object({ total: z.number().int().min(0) }),
  name: 'count',
  description:
    "Count the workspace's conversations, those the provider filed as spam too: a number and nothing of what is in them. Everyone in the workspace reads it, a watcher too. Use it to say what a copy of the workspace holds.",
  closedBecause: CLOSED,
});
