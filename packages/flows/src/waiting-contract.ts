import { route, zId } from '@buffcore/contracts';
import { z } from 'zod';

/** One email that waits for a variable her product didn't send (C-135). */
export const waitingRow = z.object({
  run: zId,
  flow: z.object({ id: zId, name: z.string() }),
  /** The event that started it, when her product's did: Sources says it waits on that event's row. */
  event: zId.nullable(),
  person: zId,
  /** The template it sends, which a fallback for the variable lets go. */
  template: z.object({ id: zId, name: z.string() }).nullable(),
  /** The variable that has no value and no fallback, as written. */
  name: z.string(),
  /** When it started waiting. */
  at: z.iso.datetime(),
});

export const listWaiting = route({
  method: 'GET',
  path: '/v1/ext/flows/waiting',
  response: z.object({ items: z.array(waitingRow) }),
  name: 'list_waiting',
  description:
    'List the emails that wait because a variable had no value and no fallback, newest first (the last 50): the run, its flow, the event that started it, whom it is for (an ID), the template and the variable. A fallback for that variable, or the value from her product, lets it go. Use it to say on Sources and on a template that an email waits.',
  closedBecause: 'A member’s own screens; machines and the AI read flows another way',
});
