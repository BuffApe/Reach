import { route, zId } from '@buffcore/contracts';
import { z } from 'zod';
import { CLOSED } from './consent-contract.ts';
import {
  IMPORT_ANSWERS,
  IMPORT_FIELDS,
  IMPORT_MAX_CHARS,
  IMPORT_PROBLEMS,
  IMPORT_STATUSES,
  ORIGIN_SOURCES,
} from './vocabulary.ts';

const count = z.number().int().nonnegative();

/** A column of her file: its name, an example from it and what we think it is. */
export const importColumn = z.object({
  header: z.string(),
  sample: z.string(),
  field: z.enum(IMPORT_FIELDS),
});

/**
 * An import as the screens show it: the file and its columns, what bringing them in will do (rows, people,
 * duplicates folded into one, rows we cannot use, how many said yes and how many did not answer) and, once
 * it ran, how many of them stand at yes and at "not yet" on email.
 */
export const importView = z.object({
  id: zId,
  source: z.enum(ORIGIN_SOURCES),
  file: z.string(),
  status: z.enum(IMPORT_STATUSES),
  columns: z.array(importColumn),
  /** One column means email: without it nobody can be brought in. */
  emailFound: z.boolean(),
  tag: z.string(),
  review: z.object({
    rows: count,
    people: count,
    merged: count,
    unusable: z.array(
      z.object({
        row: count,
        reason: z.enum(IMPORT_PROBLEMS),
        /** A Stripe customer is named as Stripe names them (empty if it has no name); a file's row has none. */
        name: z.string().optional(),
      }),
    ),
    /** People whose file says yes to email (Stripe says nothing, so none). */
    said: count,
    /** People who do not answer: they start on "not yet". From Stripe, only those new to her list. */
    blank: count,
  }),
  answer: z.enum(IMPORT_ANSWERS).nullable(),
  where: z.string(),
  result: z.object({ agreed: count, waiting: count }).nullable(),
});

const ID = z.object({ id: zId });

export const createImport = route({
  method: 'POST',
  path: '/v1/ext/contacts/imports',
  body: z.object({
    file: z.string().trim().min(1).max(200),
    /** The file's text: comma, semicolon or tab separated, the first line naming the columns. */
    text: z.string().min(1).max(IMPORT_MAX_CHARS),
  }),
  response: z.object({ import: importView }),
  name: 'create_import',
  action: { risk: 'low' },
  description:
    'Read a spreadsheet saved as CSV (comma, semicolon or tab separated, the first line naming the columns) and start an import from it: the columns are matched to email, name, phone, signed-up day and agreed-to-email by their names, and the answer says what bringing the people in would do. Nobody is added until it is started. Use it when the owner drops in a list of people.',
  carries: ['contact'],
  closedBecause: CLOSED,
});

export const connectStripe = route({
  method: 'POST',
  path: '/v1/ext/contacts/imports/stripe',
  body: z.object({}),
  response: z.object({ import: importView }),
  name: 'connect_stripe',
  action: { risk: 'low' },
  description:
    'Read the business\'s customers from the Stripe account it connected (names and emails only, never payments) and start an import from them, tagged "paying": the answer says how many are new to the people list, how many are already there (matched by email) and which have no email. Refused until Stripe is connected. Nobody is added until it is started. Use it when the owner has just connected Stripe, or taps Read again.',
  carries: ['contact'],
  closedBecause: CLOSED,
});

export const getImport = route({
  method: 'GET',
  path: '/v1/ext/contacts/imports/:id',
  params: ID,
  response: z.object({ import: importView }),
  name: 'get_import',
  audit: 'sensitive-read',
  description:
    'Read an import: its columns and what each means, what bringing the people in will do, and once it ran, how many of them agreed to email and how many have not answered. Use it to show the review and to wait for the result.',
  carries: ['contact'],
  closedBecause: CLOSED,
});

export const matchColumn = route({
  method: 'POST',
  path: '/v1/ext/contacts/imports/:id/match',
  params: ID,
  body: z.object({
    header: z.string().min(1).max(300),
    field: z.enum(IMPORT_FIELDS),
  }),
  response: z.object({ import: importView }),
  name: 'match_column',
  action: { risk: 'low' },
  description:
    'Say what one column of an import means (email, name, phone, signed up on, agreed to email, or not used). A meaning belongs to one column, so choosing it for this one frees it from another. Refused once the import has started. Answers the import with what it would do now.',
  carries: ['contact'],
  closedBecause: CLOSED,
});

export const startImport = route({
  method: 'POST',
  path: '/v1/ext/contacts/imports/:id/start',
  params: ID,
  body: z.object({
    /** What she says about the people who left the consent column blank: yes (her choice), or not sure (they have not answered). */
    answer: z.enum(IMPORT_ANSWERS).default('unsure'),
    /** Where they signed up, in her words: the note behind a yes she gave for them. */
    where: z.string().trim().max(200).default(''),
  }),
  response: z.object({ import: importView }),
  name: 'start_import',
  action: { risk: 'low' },
  description:
    'Bring the people of an import in, on the worker: each becomes a contact (people who share an address become one) with the tag, and what the file says about email is written down with the file as its source. People the file does not answer for start on not yet; only answer yes says yes for them, with where as the note. A stop already on record is never overwritten. Answers the import, running. Use it when the owner approves the review.',
  carries: ['contact'],
  closedBecause: CLOSED,
});
