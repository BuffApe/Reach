import { route, zId } from '@buffcore/contracts';
import { z } from 'zod';
import { flowRow, stepInput, stopRules } from './flow-contract.ts';
import { MAX_STEPS } from './flow-vocabulary.ts';
import { MAX_SENTENCE, STARTERS } from './recipe-vocabulary.ts';
import { triggerInput } from './trigger-settings.ts';

/** The same closed door as the flow engine's routes: the owner's own screens, never a machine or the AI. */
const CLOSED =
  'The recipe screens are the owner’s: a flow is made and changed by the owner in the app, and machines and the AI do not change them';

/** How many people are in a flow, how many finished, and how many emails it sent: counts, never names. */
export const flowCounts = z.object({
  /** Runs going, waiting or held now. */
  inIt: z.number().int().nonnegative(),
  /** Runs that reached their last step. */
  finished: z.number().int().nonnegative(),
  /** Runs held for a person to fix. */
  held: z.number().int().nonnegative(),
  /** Emails and texts its send steps sent. */
  sent: z.number().int().nonnegative(),
  /** Runs a reply stopped (C-138). */
  replied: z.number().int().nonnegative(),
  /** Runs another stop rule ended early: her product's event, unsubscribing, or a Decide after a wait. */
  stopped: z.number().int().nonnegative(),
});

/** A flow and its counts. */
export const flowWithCounts = flowRow.extend({ counts: flowCounts });

export const listFlows = route({
  method: 'GET',
  path: '/v1/ext/flows/flows',
  response: z.object({ items: z.array(flowWithCounts) }),
  name: 'list_flows',
  description:
    'List the workspace’s flows, newest first, each with what starts it, its steps in order, whether it is on, and how many people are in it, finished it or are held. Use it for the flows screen.',
  closedBecause: CLOSED,
});

export const getFlow = route({
  method: 'GET',
  path: '/v1/ext/flows/flows/:id',
  params: z.object({ id: zId }),
  response: z.object({ flow: flowWithCounts }),
  name: 'get_flow',
  description:
    'Read one flow: what starts it, its steps in order, whether it is on, and its counts. Answers 404 for a flow that is not this workspace’s.',
  closedBecause: CLOSED,
});

/** Someone in a flow, by the name `contacts` gives them (empty when it has none, or is not there). */
export const flowPerson = z.object({ id: zId, name: z.string() });

export const getFlowPeople = route({
  method: 'GET',
  path: '/v1/ext/flows/flows/:id/people',
  params: z.object({ id: zId }),
  response: z.object({
    /** Those in it now, latest first: where each is, and when the next step goes if it waits for a time. */
    inIt: z.array(
      flowPerson.extend({
        held: z.boolean(),
        /**
         * The value a held send waits for, its template's variable by name ("plan name"), when that is
         * what holds it (C-144); null when something else holds it or it isn't held.
         */
        heldFor: z.string().nullable(),
        nextAt: z.iso.datetime().nullable(),
        /** Their own time zone (C-138), for when the next step goes in their time; none without contacts. */
        zone: z.string().nullable(),
      }),
    ),
    /** Those who reached its last step, latest first. */
    finished: z.array(flowPerson),
    /** How many more finished than are listed. */
    finishedMore: z.number().int().nonnegative(),
    /** Those a reply stopped it for (C-138), latest first, with when. */
    replied: z.array(flowPerson.extend({ at: z.iso.datetime() })),
    /** Those another stop rule took out early, latest first: why, the event it names, and when. */
    stopped: z.array(
      flowPerson.extend({
        why: z.enum(['event', 'unsubscribed', 'waited']),
        event: z.string().nullable(),
        at: z.iso.datetime(),
      }),
    ),
  }),
  name: 'get_flow_people',
  audit: 'sensitive-read',
  description:
    'Who is in a flow, who finished it, and who it stopped for early and why (they replied, her product said they did one of its stop events, they unsubscribed, or they did what a wait waited for), by name (from contacts, the latest few of each), with where each one is and when the next step goes. Use it for the screen of who is in a flow. Answers 404 for a flow that is not this workspace’s.',
  carries: ['contact'],
  closedBecause: CLOSED,
});

export const updateFlow = route({
  method: 'PUT',
  path: '/v1/ext/flows/flows/:id',
  params: z.object({ id: zId }),
  body: z
    .object({
      name: z.string().trim().min(1).max(200).optional(),
      trigger: triggerInput.optional(),
      /** The whole list, in the order wanted: it replaces the steps the flow has. */
      steps: z.array(stepInput).min(1).max(MAX_STEPS).optional(),
    })
    .refine((body) => body.name || body.trigger || body.steps),
  response: z.object({ flow: flowWithCounts }),
  name: 'update_flow',
  action: { risk: 'low' },
  description:
    'Change a flow’s name, what starts it, or its steps (the whole list, in the order wanted, which replaces the steps it has). It keeps its state: a flow that is on keeps going with the new steps, and a run goes on from the place it is at. Answers 404 for a flow that is not this workspace’s.',
  closedBecause: CLOSED,
});

export const setFlowStops = route({
  method: 'PUT',
  path: '/v1/ext/flows/flows/:id/stops',
  params: z.object({ id: zId }),
  body: stopRules,
  response: z.object({ flow: flowWithCounts }),
  name: 'set_flow_stops',
  action: { risk: 'low' },
  description:
    'Change when a flow stops for someone (C-138): when they reply (on or off), and which of her product’s events stop it (up to 10, by name). They unsubscribe always stops it. It can change while the flow is on, a playbook’s flow too, and reaches the people in it from their next step; it never asks for the flow to be turned on again. Answers 404 for a flow that is not this workspace’s.',
  closedBecause: CLOSED,
});

export const getRecipeChoices = route({
  method: 'GET',
  path: '/v1/ext/flows/recipes',
  response: z.object({
    /** The starting points a new flow can be made from, in the language of the call. */
    starters: z.array(z.object({ id: z.enum(STARTERS), name: z.string(), preview: z.string() })),
    /** The messages a send step starts from, each with its subject and body. */
    messages: z.array(z.object({ id: z.string(), subject: z.string(), body: z.string() })),
    /** The events of the owner’s product a flow may start from. */
    events: z.array(z.object({ id: z.string(), name: z.string() })),
  }),
  name: 'get_recipe_choices',
  description:
    'The fixed choices a recipe is made from: the starting points, the messages a send step may use and the events a flow may start from, in the language of the call.',
  closedBecause: CLOSED,
});

export const makeRecipe = route({
  method: 'POST',
  path: '/v1/ext/flows/recipes',
  body: z
    .object({
      /** One of the starting points: no AI is used. */
      starter: z.enum(STARTERS).optional(),
      /** The owner’s own sentence: "When someone’s trial ends without paying, email them twice, then tell me." */
      sentence: z.string().trim().min(1).max(MAX_SENTENCE).optional(),
    })
    .refine((body) => Boolean(body.starter) !== Boolean(body.sentence)),
  response: z.object({
    /** False when the sentence could not be made into a recipe from the fixed choices: the owner is asked to choose. */
    understood: z.boolean(),
    name: z.string(),
    trigger: triggerInput,
    steps: z.array(stepInput),
  }),
  name: 'make_recipe',
  action: { risk: 'low' },
  description:
    'Show a recipe back before anything is made: from a starting point, or from the owner’s sentence read by the AI, which chooses only from the fixed events, waits, messages and steps. Nothing is saved and nothing runs: the owner confirms it with create_flow and turns it on with set_flow_state. When the sentence cannot be made into a recipe, understood is false and the steps are empty.',
  closedBecause: CLOSED,
});
