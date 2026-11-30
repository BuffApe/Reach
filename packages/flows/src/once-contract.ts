import { route, zId } from '@buffcore/contracts';
import { z } from 'zod';
import { MARKETING_PLAYBOOKS } from './once-vocabulary.ts';
import { getUpdateCard } from './update-contract.ts';
import { BODY_MAX, UPDATE_STATUSES, WHEN_KINDS } from './update-vocabulary.ts';

const params = z.object({ key: z.enum(MARKETING_PLAYBOOKS) });
const path = '/v1/ext/flows/playbooks/:key/update';
const closedBecause = 'Playbook updates are reviewed by a signed-in person.';
const numbers = z.object({ paying: z.number().int(), revenueCents: z.number().int() });

export const getPlaybookUpdate = route({
  method: 'GET',
  path,
  params,
  name: 'get_playbook_update',
  response: z.object({
    subject: z.string(),
    body: z.string(),
    from: z.string(),
    address: z.string().nullable(),
    when: z.enum(WHEN_KINDS),
    topic: z.string(),
    card: getUpdateCard.response,
    started: z.object({ id: zId, status: z.enum(UPDATE_STATUSES) }).nullable(),
    waiting: z.object({ id: zId, subject: z.string() }).nullable(),
  }),
  description:
    'Preview a launch announcement or a beta feedback update with the update card checks.',
  carries: ['contact', 'content'],
  audit: 'sensitive-read',
  closedBecause,
});

export const startPlaybookUpdate = route({
  method: 'POST',
  path,
  params,
  body: z.object({}),
  name: 'start_playbook_update',
  response: z.object({ id: zId }),
  description: 'Open the playbook’s filled-in draft without a draft charge.',
  carries: ['contact', 'content'],
  action: { risk: 'low' },
  closedBecause,
});

export const getInvestorUpdate = route({
  method: 'GET',
  path: '/v1/ext/flows/playbooks/investor/update',
  name: 'get_investor_update',
  response: z.object({
    key: z.string(),
    subject: z.string(),
    body: z.string(),
    from: z.string().nullable(),
    people: z.array(z.object({ id: zId, name: z.string(), email: z.string() })),
    numbers: numbers.nullable(),
    previous: numbers.nullable(),
    owner: z.string().nullable(),
    canSend: z.boolean(),
    block: z.string().nullable(),
    atMostCents: z.number().int(),
    balanceCents: z.number().int().nullable(),
    sent: z.object({ at: z.iso.datetime(), cents: z.number().int() }).nullable(),
  }),
  description: 'Read this month’s investor update, Stripe figures, recipients and send checks.',
  carries: ['contact', 'content'],
  audit: 'sensitive-read',
  closedBecause,
});

export const sendInvestorUpdate = route({
  method: 'POST',
  path: getInvestorUpdate.path,
  name: 'send_investor_update',
  body: z.object({ key: z.string().length(64), body: z.string().trim().min(1).max(BODY_MAX) }),
  response: getInvestorUpdate.response,
  description: 'Send the reviewed investor update once per month from the Owner’s own address.',
  carries: ['contact', 'content'],
  action: { risk: 'high' },
  closedBecause,
});
