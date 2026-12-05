import { route, zId } from '@buffcore/contracts';
import { z } from 'zod';
import {
  BODY_MAX,
  FALLBACK_MAX,
  FALLBACKS_MAX,
  NAME_MAX,
  PURPOSES,
  SUBJECT_MAX,
} from './template-vocabulary.ts';
import { CHANNELS } from './vocabulary.ts';

/** Who may change templates: the signed-in member in the app; never a machine or the AI. */
const CLOSED =
  'Templates are written by the owner in the app; machines and the AI do not change them';

/**
 * Her word for each variable that has no value (C-135), by its name as written: "there" for
 * `{first name}`, none for `{plan}`. A variable with none holds a send that has no value for it.
 */
const fallbacks = z
  .record(z.string().trim().min(1).max(40), z.string().trim().max(FALLBACK_MAX))
  .refine((all) => Object.keys(all).length <= FALLBACKS_MAX)
  .default({});

/** What a template says in one version: the owner's words, and her word for each variable with no value. */
const words = {
  subject: z.string().trim().max(SUBJECT_MAX).default(''),
  body: z.string().trim().min(1).max(BODY_MAX),
  fallbacks,
};

/** One saved version: its number, when it was saved, its words, the variables they use and their fallbacks. */
export const versionRow = z.object({
  n: z.number().int().positive(),
  at: z.iso.datetime(),
  subject: z.string(),
  body: z.string(),
  fallbacks: z.record(z.string(), z.string()),
  variables: z.array(z.string()),
});

/** A template: what it is for, where it goes from, the version a flow uses, and what it last sent. */
export const templateRow = z.object({
  id: zId,
  purpose: z.enum(PURPOSES),
  channel: z.enum(CHANNELS),
  name: z.string(),
  /** The line the owner chose; none means the workspace's own line for the channel. */
  lineId: zId.nullable(),
  /** The version a flow uses. */
  current: z.number().int().positive(),
  /** The last message a flow sent from it, and how many it has sent so far; none before the first. */
  last: z.object({ at: z.iso.datetime(), count: z.number().int().nonnegative() }).nullable(),
  /** The flows whose send step uses it. */
  usedBy: z.array(z.object({ id: zId, name: z.string() })),
  /** The start of the version in use's words (C-135): what a flow's Send step shows of it. */
  opening: z.string(),
});

/** How many went from one place, when the newest went, and to whom by name (none when unknown). */
const sentRow = z.object({
  at: z.iso.datetime(),
  count: z.number().int().nonnegative(),
  to: z.string().nullable(),
});

/** Where a template's emails came from (C-137): her product's one call, and each flow that sends it. */
export const sentFrom = z.object({
  product: sentRow.nullable(),
  flows: z.array(sentRow.extend({ id: zId, name: z.string() })),
});

/** A template with every version it has, oldest first, and where what it sent came from. */
export const templateView = z.object({
  template: templateRow,
  versions: z.array(versionRow),
  sent: sentFrom,
});

const lineChoice = zId.nullable().optional();

export const listTemplates = route({
  method: 'GET',
  path: '/v1/ext/flows/templates',
  response: z.object({ templates: z.array(templateRow) }),
  name: 'list_templates',
  description:
    'List the workspace’s templates, each with what it is for, the version a flow uses, the last message a flow sent from it and how many it has sent so far, and the flows that use it. Oldest first.',
  mcp: true,
});

export const getTemplate = route({
  method: 'GET',
  path: '/v1/ext/flows/templates/:id',
  params: z.object({ id: zId }),
  response: templateView,
  name: 'get_template',
  description:
    'Read one template with every version it has, oldest first, and which one a flow uses. Answers 404 for a template that is not this workspace’s.',
  mcp: true,
});

export const createTemplate = route({
  method: 'POST',
  path: '/v1/ext/flows/templates',
  body: z.object({
    purpose: z.enum(PURPOSES),
    channel: z.enum(CHANNELS).default('email'),
    name: z.string().trim().min(1).max(NAME_MAX),
    lineId: lineChoice,
    ...words,
  }),
  response: templateView,
  name: 'create_template',
  action: { risk: 'low' },
  description:
    'Make a template: what it is for (sales, newsletter, transactional, support or updates), its channel, a name, and its words with variables such as {first name}, {plan} or {order total}, each with its own word to use when it has no value. Any name of letters, digits and spaces, up to 40, is a variable: it fills from the event that started the run (a space reads an underscore), then the person (first name, last name, full name, email, company), then the business ({product}). Its first save is version 1, which a flow uses. A transactional template is marked for the gate (no marketing consent; a preferences link, not an unsubscribe). Answers 400 and names a variable that cannot be one.',
  closedBecause: CLOSED,
});

export const updateTemplate = route({
  method: 'PUT',
  path: '/v1/ext/flows/templates/:id',
  params: z.object({ id: zId }),
  body: z.object({
    name: z.string().trim().min(1).max(NAME_MAX).optional(),
    purpose: z.enum(PURPOSES).optional(),
    lineId: lineChoice,
  }),
  response: templateView,
  name: 'update_template',
  action: { risk: 'low' },
  description:
    'Change what a template is called, what it is for, or the line it goes from (none: the workspace’s own line). Its words are not changed here; saving them makes a new version.',
  closedBecause: CLOSED,
});

export const saveTemplateVersion = route({
  method: 'POST',
  path: '/v1/ext/flows/templates/:id/versions',
  params: z.object({ id: zId }),
  body: z.object(words),
  response: templateView,
  name: 'save_template_version',
  action: { risk: 'low' },
  description:
    'Save new words, and a word for each variable with no value, as the next version of a template, which a flow uses from then on; the version before it is kept and can be chosen again. Answers 400 and names a variable that cannot be one.',
  closedBecause: CLOSED,
});

export const useTemplateVersion = route({
  method: 'PUT',
  path: '/v1/ext/flows/templates/:id/current',
  params: z.object({ id: zId }),
  body: z.object({ version: z.number().int().positive() }),
  response: templateView,
  name: 'use_template_version',
  action: { risk: 'low' },
  description:
    'Choose which version of a template a flow uses, to go back to an earlier one. A flow whose send step names a version keeps that one. Answers 404 for a version the template does not have.',
  closedBecause: CLOSED,
});

export const testSendTemplate = route({
  method: 'POST',
  path: '/v1/ext/flows/templates/:id/test',
  params: z.object({ id: zId }),
  body: z.object({
    /** The words as she is editing them; the version a flow uses when she gives none. */
    subject: z.string().trim().max(SUBJECT_MAX).optional(),
    body: z.string().trim().min(1).max(BODY_MAX).optional(),
    fallbacks: fallbacks.optional(),
  }),
  response: z.object({
    status: z.enum(['sent', 'held']),
    /** Her own address, where it went. */
    to: z.string(),
    /** Why it did not go, in plain words; empty when it did. */
    text: z.string(),
  }),
  name: 'test_send_template',
  description:
    'Send the template, filled with a made-up person and event, to the caller’s own address only. It passes the same cost and spam checks as any send; a variable that has no value in the sample takes its fallback, and one with neither shows as written. Answers held, with why, when a check says wait.',
  carries: ['content', 'contact'],
  closedBecause: 'A member’s own test, to their own address; it never takes another address',
});
