import { route, zId } from '@buffcore/contracts';
import { z } from 'zod';
import { CLOSED } from './consent-contract.ts';
import { person } from './person-contract.ts';

/** Whether `Intl` knows the name as a time zone. The app imports this file, so it takes nothing from the server. */
const isZone = (name: string) => {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: name });
    return true;
  } catch {
    return false;
  }
};

/** What may change on a person by hand or by a flow: their name and their time zone, and at least one. */
export const updatePersonBody = z
  .object({
    name: z.string().trim().max(200).optional(),
    zone: z.string().trim().min(1).max(64).refine(isZone).optional(),
  })
  .refine((body) => body.name !== undefined || body.zone !== undefined);

export const updatePerson = route({
  method: 'PUT',
  path: '/v1/ext/contacts/people/:id',
  params: z.object({ id: zId }),
  body: updatePersonBody,
  response: z.object({ person }),
  name: 'update_person',
  action: { risk: 'low' },
  flow: true,
  description:
    'Change what is written on a person: their name, their time zone (a name such as Europe/London; it counts as given, so it wins over a guess from a phone number), or both. Give at least one. Answers the person. Use it when a flow or the owner knows better than the file did.',
  carries: ['contact'],
  closedBecause: CLOSED,
});
