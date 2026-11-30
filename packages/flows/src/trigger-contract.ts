import { route, zId } from '@buffcore/contracts';
import { z } from 'zod';
import { flowRow, runRow } from './flow-contract.ts';
import { MAX_DATA } from './flow-vocabulary.ts';
import { triggerInput } from './trigger-settings.ts';

const CLOSED =
  'Flows start from the packages that trigger them and are changed by the owner in the app; machines and the AI do not start them';

export const setFlowTrigger = route({
  method: 'PUT',
  path: '/v1/ext/flows/flows/:id/trigger',
  params: z.object({ id: zId }),
  body: triggerInput,
  response: z.object({ flow: flowRow }),
  name: 'set_flow_trigger',
  action: { risk: 'low' },
  description:
    'Say what starts a flow: a person or a package starting it (manual), an event from the business’s product by its name (such as signed_up), or a time (once on a day, every week on a day of the week, or a number of days before or after a date, at a time of day on the clock of the person it is about). Runs already going keep going. Answers the flow, or 404 for one that is not this workspace’s.',
  closedBecause: CLOSED,
});

export const schedule = route({
  method: 'POST',
  path: '/v1/ext/flows/schedule',
  body: z.object({
    flow: zId,
    /** The person the run is about: their time zone says when their time comes, and the gate checks them. */
    person: zId,
    /** Small values the steps may read; a flow counted from a date of each person reads it here. */
    data: z
      .record(z.string().max(100), z.string().max(200))
      .default({})
      .refine((data) => Object.keys(data).length <= MAX_DATA),
  }),
  response: z.object({ run: runRow, created: z.boolean() }),
  name: 'schedule',
  action: { risk: 'low' },
  description:
    'Put a person on a flow that starts at a time: its next time comes on their own clock and in their own time zone (UTC when theirs is not known), then the flow runs for them on the worker. A flow that starts every week is queued again for the week after, each time it starts. Safe to repeat: the same person and the same day answer the run already there. Answers the run, and whether it is new. Answers 409 for a flow that is not on, one that does not start at a time, or a time that has passed with none after it, 400 for a flow counted from a date the call did not give, and 404 for one that is not this workspace’s.',
  closedBecause: CLOSED,
});
