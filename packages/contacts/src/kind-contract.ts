import { route, zId } from '@buffcore/contracts';
import { z } from 'zod';
import { CLOSED } from './consent-contract.ts';
import { kind, person } from './person-contract.ts';
import { KIND_WHY_MAX, KINDS_ASKED_MAX } from './vocabulary.ts';

const ID = z.object({ id: zId });

export const setKind = route({
  method: 'POST',
  path: '/v1/ext/contacts/people/:id/kind',
  params: ID,
  body: z.object({ kind: kind.nullable() }),
  response: z.object({ person }),
  name: 'set_kind',
  action: { risk: 'low' },
  description:
    "Say what a person is to the business (customer, investor, partner, supplier, candidate, advisor, press, personal or other), or give null to make them New again. A kind only sorts people: it changes nothing about what they agreed to, and nobody is told. Answers the person. Reach's own suggestion is kept, so setting null brings it back to be answered.",
  carries: ['contact'],
  closedBecause: CLOSED,
});

export const suggestKind = route({
  method: 'POST',
  path: '/v1/ext/contacts/people/:id/kind/suggestion',
  params: ID,
  body: z.object({ kind, why: z.string().trim().max(KIND_WHY_MAX).default('') }),
  response: z.object({ person }),
  name: 'suggest_kind',
  action: { risk: 'low' },
  description:
    'Suggest what a person is, with why in a line. It only waits on a member, who takes it or dismisses it: it never sets their kind, and a person who already has one is left as they are. A new suggestion replaces the one waiting. Answers the person. Use it when the AI has read what someone wrote and has a guess.',
  carries: ['contact'],
  closedBecause: CLOSED,
});

export const dismissKindSuggestion = route({
  method: 'DELETE',
  path: '/v1/ext/contacts/people/:id/kind/suggestion',
  params: ID,
  response: z.object({ person }),
  name: 'dismiss_kind_suggestion',
  action: { risk: 'low' },
  description:
    'Throw away the kind Reach suggested for a person; nothing waits afterwards, and their kind is as it was. A person with no suggestion changes nothing. Answers the person.',
  carries: ['contact'],
  closedBecause: CLOSED,
});

export const getKinds = route({
  method: 'GET',
  path: '/v1/ext/contacts/kinds',
  query: z.object({
    /** The people to ask about, by ID, separated by commas: at most a hundred. */
    ids: z
      .string()
      .trim()
      .min(1)
      .max(KINDS_ASKED_MAX * 40),
  }),
  response: z.object({ items: z.array(z.object({ id: zId, kind: kind.nullable() })) }),
  name: 'get_kinds',
  description:
    'Say what each of up to a hundred people is to the business, by ID (ids, separated by commas): their kind, or null while they are New. A person merged into another answers as the one they became, under the ID that was asked. Someone who is not here is left out. Use it to put a kind beside each sender in a list.',
  audit: 'sensitive-read',
  carries: ['contact'],
  closedBecause: CLOSED,
});
