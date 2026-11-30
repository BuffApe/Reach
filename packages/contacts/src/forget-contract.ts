import { route, zId } from '@buffcore/contracts';
import { z } from 'zod';
import { CLOSED } from './consent-contract.ts';
// The states live apart from the entity, so the app's bundle never reaches the database layer.
import { FORGET_STATES } from './forget-states.ts';
import { kind } from './person-contract.ts';

/** What Reach holds of one person, part by part: each is a count, and a part with none is 0. */
const holds = z.record(z.string(), z.number().int().min(0));

/** The person a forget is about, while they are kept; none once it has run. */
const who = z.object({
  id: zId,
  name: z.string(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
});

/** One forget: who on the team asked and when, where it stands, and, once it ran, what went and no name. */
export const forgetRow = z.object({
  id: zId,
  status: z.enum(FORGET_STATES),
  askedBy: zId,
  askedAt: z.iso.datetime(),
  holdUntil: z.iso.datetime(),
  endedAt: z.iso.datetime().nullable(),
  removed: holds.nullable(),
  copies: z.number().int().min(0),
  person: who.nullable(),
});

/** Every forget of the workspace, newest first; anyone in the workspace reads where things stand. */
export const privacyList = route({
  method: 'GET',
  path: '/v1/ext/contacts/privacy/forgets',
  response: z.object({ items: z.array(forgetRow), holdDays: z.number().int() }),
  name: 'privacy_list',
  description:
    "List the workspace's forgets, newest first: who on the team asked and when, where each stands (waiting out its hold, kept, done or failed), who it is about while they are kept, and, for one that ran, how many of each part it removed, with no name, and how many ready copies it ended. Use it for Privacy's list of requests.",
  audit: 'sensitive-read',
  carries: ['contact'],
  closedBecause: CLOSED,
});

/** Find the person who asked: by a name or an address. Only the Owner asks. */
export const privacyFind = route({
  method: 'GET',
  path: '/v1/ext/contacts/privacy/find',
  query: z.object({ q: z.string().trim().max(200) }),
  response: z.object({ items: z.array(who) }),
  name: 'privacy_find',
  description:
    "Find a person by a name or an address, up to twenty, for the Owner to open what Reach holds about them. Someone already forgotten can't be found; someone in a forget's hold can. Use it when someone asks for their copy or to be forgotten.",
  audit: 'sensitive-read',
  carries: ['contact'],
  closedBecause: CLOSED,
});

/** What Reach holds about one person, and where a forget of them stands. Only the Owner reads it. */
export const privacyPerson = route({
  method: 'GET',
  path: '/v1/ext/contacts/privacy/people/:id',
  params: z.object({ id: zId }),
  response: z.object({
    person: who.extend({ kind: kind.nullable(), tags: z.array(z.string()) }),
    holds: holds,
    forget: forgetRow.nullable(),
    copies: z.number().int().min(0),
    holdDays: z.number().int(),
  }),
  name: 'privacy_person',
  description:
    "Read what Reach holds about one person, part by part, as the packages that hold a piece say they would erase it, with where a forget of them stands and how many ready copies of the workspace a forget would end. Only the Owner reads it. Use it for the person's page in Privacy.",
  audit: 'sensitive-read',
  carries: ['contact'],
  closedBecause: CLOSED,
});

/** Ask to forget one person: they leave People at once, and it runs after the hold. */
export const privacyForget = route({
  method: 'POST',
  path: '/v1/ext/contacts/privacy/people/:id/forget',
  params: z.object({ id: zId }),
  response: forgetRow,
  name: 'privacy_forget',
  action: { risk: 'high' },
  description:
    'Ask to forget one person. They leave People and every update and flow at once; a reply in their own conversation still reaches them until the day it runs. After the hold their record, messages, notes, memories and what the AI did about them are erased and only a one-way code of their address stays, so they are never messaged again. Only the Owner, with a sign-in in the last 10 minutes. Asking again while one waits answers that one.',
  carries: ['contact'],
  closedBecause: CLOSED,
});

/** Keep someone during the hold: they are in People again. */
export const privacyKeep = route({
  method: 'POST',
  path: '/v1/ext/contacts/privacy/people/:id/keep',
  params: z.object({ id: zId }),
  response: forgetRow,
  name: 'privacy_keep',
  action: { risk: 'low' },
  description:
    'Stop a forget during its hold: the person is in People again and nothing is erased. Only the Owner. A forget that has run cannot be stopped.',
  carries: ['contact'],
  closedBecause: CLOSED,
});
