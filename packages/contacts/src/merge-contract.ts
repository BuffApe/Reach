import { route, zId } from '@buffcore/contracts';
import { z } from 'zod';
import { CLOSED } from './consent-contract.ts';
import { person, suggestion, undo } from './person-contract.ts';
import { CHANNELS } from './vocabulary.ts';

const ID = z.object({ id: zId });

/** People who may be one person (C-007), merging them, and undoing a merge. */
export const listDuplicates = route({
  method: 'GET',
  path: '/v1/ext/contacts/duplicates',
  response: z.object({
    items: z.array(
      z.object({
        first: suggestion,
        second: suggestion,
        /** The channel of the address they share (email first when both). */
        by: z.enum(CHANNELS),
      }),
    ),
  }),
  name: 'list_duplicates',
  description:
    'List pairs of people who may be the same person: two records that hold the same email address or phone number, written however it was. At most one hundred pairs. Use it to find who to merge.',
  audit: 'sensitive-read',
  carries: ['contact'],
  closedBecause: CLOSED,
});

export const merge = route({
  method: 'POST',
  path: '/v1/ext/contacts/people/:id/merge',
  params: ID,
  body: z.object({ otherId: zId }),
  response: z.object({ person, merge: undo }),
  name: 'merge',
  action: { risk: 'low' },
  description:
    "Merge the person in the path with another record of the same person: the other one's addresses and tags join the first, both histories are kept, and the first one's primary addresses stay the ones updates go to. It can be undone for ten minutes. Answers the kept person and the merge to undo. Use it when two records are one person.",
  carries: ['contact'],
  closedBecause: CLOSED,
});

export const undoMerge = route({
  method: 'POST',
  path: '/v1/ext/contacts/merges/:id/undo',
  params: ID,
  body: z.object({}),
  response: z.object({ person }),
  name: 'undo_merge',
  action: { risk: 'low' },
  description:
    'Undo a merge made in the last ten minutes: the two people are separate again, each with their own addresses and tags. Refused once the time has passed, when it was already undone, or after the kept person was merged into someone else. Answers the kept person.',
  carries: ['contact'],
  closedBecause: CLOSED,
});
