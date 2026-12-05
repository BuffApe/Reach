import { route, zId } from '@buffcore/contracts';
import { z } from 'zod';
import { stopRules } from './flow-contract.ts';
import {
  AUDIENCES,
  MAX_BODY,
  MAX_RECIPE_STEPS,
  MAX_TITLE,
  PLAYBOOK_STATES,
  SPEC_KINDS,
} from './playbook-vocabulary.ts';

/** The same closed door as the recipe screens: the owner's own screens, never a machine or the AI. */
const CLOSED =
  'Playbooks are turned on and off by the owner in the app, with the recipe she has read: machines and the AI do not turn them on';

const key = z.string().min(1).max(40);

/** One step of the recipe as the owner sees it: when it starts, what it decides, what it does. */
export const playbookStep = z.object({
  id: z.string(),
  kind: z.enum(SPEC_KINDS),
  title: z.string(),
  detail: z.string().optional(),
  /** A send step's whole email. */
  body: z.string().optional(),
  options: z.array(z.object({ id: z.string(), label: z.string() })).optional(),
  chosen: z.string().optional(),
});

/** Who it reaches: in full, and in a few words for the line under its name. */
const reach = z.object({ who: z.string(), short: z.string() });

const welcomeSummary = z.object({
  replied: z.number().int().nonnegative(),
  skipped: z.number().int().nonnegative(),
  stopped: z.number().int().nonnegative(),
  latest: z.object({ name: z.string(), thread: zId.nullable() }).nullable(),
});

const welcomeProgress = z.object({
  emails: z.array(
    z.object({ id: z.string(), number: z.number(), sent: z.number(), opened: z.number() }),
  ),
  next: z.array(
    z.object({
      id: zId,
      name: z.string(),
      at: z.iso.datetime(),
      zone: z.string(),
      number: z.number(),
      quiet: z.boolean(),
      ifOpened: z.boolean(),
    }),
  ),
  neverOpened: z.array(z.string()),
  notAgreed: z.number(),
  replied: z.number(),
  latest: welcomeSummary.shape.latest,
});

/** A playbook in the list: what it does in a line, where it stands, and what it has sent. */
export const playbookRow = z.object({
  key,
  name: z.string(),
  line: z.string(),
  icon: z.string(),
  audience: z.enum(AUDIENCES),
  state: z.enum(PLAYBOOK_STATES),
  /** Emails its flow sent; none until it has been turned on. */
  sent: z.number().int().nonnegative(),
  needsSignUps: z.boolean().optional(),
  needsFirstNote: z.boolean().optional(),
  welcomeSummary: welcomeSummary.optional(),
  nudgeSummary: z.object({ told: z.number().int().positive(), at: z.iso.datetime() }).optional(),
  waitlistSummary: z
    .object({
      confirmed: z.number(),
      milestone: z
        .object({ passed: z.number(), at: z.iso.datetime(), next: z.number().nullable() })
        .nullable(),
    })
    .optional(),
});

export const listPlaybooks = route({
  method: 'GET',
  path: '/v1/ext/flows/playbooks',
  response: z.object({
    items: z.array(playbookRow),
    /** How many are on now: the starters, which are always on, and those she turned on. */
    on: z.number().int().nonnegative(),
  }),
  name: 'list_playbooks',
  carries: ['contact'],
  audit: 'sensitive-read',
  description:
    'List the ready-made playbooks in the language of the call: the starters, the founding team’s, and the small-business ones that come after the first release, each with what it does in a line, where it stands for this workspace (ready, on, off, cannot turn on yet, a starter or later) and how many emails it has sent.',
  closedBecause: CLOSED,
});

export const getPlaybook = route({
  method: 'GET',
  path: '/v1/ext/flows/playbooks/:key',
  params: z.object({ key }),
  response: z.object({
    playbook: playbookRow.extend({
      steps: z.array(playbookStep),
      reach,
      /** Who it reaches by the choice a decide step makes, when a choice narrows it. */
      reachBy: z.record(z.string(), reach),
      words: z.string(),
      overlapLimit: z.number().optional(),
      nudge: z
        .object({
          needsFirstNote: z.boolean(),
          offerNeed: z
            .object({ topic: z.string(), agreed: z.number(), askable: z.number() })
            .nullable(),
          month: z.object({ title: z.string(), body: z.string() }).nullable(),
          plain: z.object({ title: z.string(), body: z.string() }).nullable(),
          takeover: z.string().nullable(),
          takenOver: z.string().nullable(),
          pause: z.object({ updateId: zId.nullable() }).nullable(),
          limit: z.number().nullable(),
          progress: z
            .object({
              entered: z.number(),
              did: z.number(),
              replied: z.number(),
              spentCents: z.number(),
              told: z.array(z.object({ id: zId, name: z.string() })),
            })
            .nullable(),
        })
        .optional(),
      channel: z.enum(['email', 'text']),
      /** The flow it is, once turned on. */
      flow: zId.nullable(),
      counts: z.object({
        inIt: z.number().int().nonnegative(),
        finished: z.number().int().nonnegative(),
        held: z.number().int().nonnegative(),
        sent: z.number().int().nonnegative(),
        skipped: z.number().int().nonnegative(),
      }),
      /**
       * What is missing before it can turn on: nobody has said yes to its topic. `askable` is how many
       * agreed to email and could be asked about it.
       */
      welcome: z
        .object({
          product: z.string(),
          signature: z.string().nullable().optional(),
          takeover: z.string().nullable(),
          takenOver: z.string().nullable(),
          limit: z.number(),
          progress: welcomeProgress.nullable(),
        })
        .optional(),
      need: z
        .object({
          topic: z.string(),
          agreed: z.number().int().nonnegative(),
          askable: z.number().int().nonnegative(),
        })
        .nullable(),
      /**
       * When it stops for someone (C-138), for the welcome series and the nudges: its flow's rules, or
       * what it starts with before it has one. None for the others.
       */
      stops: stopRules.nullable(),
    }),
  }),
  name: 'get_playbook',
  carries: ['contact'],
  audit: 'sensitive-read',
  description:
    'Read one playbook as the recipe the owner sees: its steps with their words filled for her business (or as she kept them), who it reaches, where its words come from, its numbers once turned on, what is missing before it can turn on, and (for the welcome series and the nudges) when it stops for someone. Nothing is sent and nothing starts. Answers 404 for a key that is not a playbook.',
  closedBecause: CLOSED,
});

export const keptStep = z.object({
  id: z.string().min(1).max(40),
  title: z.string().trim().min(1).max(MAX_TITLE),
  body: z.string().max(MAX_BODY).optional(),
  chosen: z.string().max(40).optional(),
});

export const setPlaybookState = route({
  method: 'PUT',
  path: '/v1/ext/flows/playbooks/:key/state',
  params: z.object({ key }),
  body: z.object({
    state: z.enum(['on', 'off']),
    /** Turning on: the recipe as she has it, every step in her order with her words and her pick. */
    steps: z.array(keptStep).min(1).max(MAX_RECIPE_STEPS).optional(),
    /** Turning on the series or a nudge: the stop rules she set before it had a flow (C-138). */
    stops: stopRules.optional(),
  }),
  response: z.object({ playbook: getPlaybook.response.shape.playbook }),
  name: 'set_playbook_state',
  carries: ['contact'],
  action: { risk: 'low' },
  description:
    'Turn a playbook on or off. On makes (or turns back on) the flow the recipe she sees describes: her pick, the steps as she moved, removed or reworded them and the email as she edited it; nobody already in her list is reached, only people who get in afterwards, and every send passes the gate. Turning on costs nothing and sends nothing. Off stops anyone new getting in; the people in it and its numbers stay. A playbook that is on takes no new steps until it is turned off. Answers 409 for a starter or one that comes after the first release, and for one nobody has said yes to, and for a welcome series whose product has yet to send a real sign-up.',
  closedBecause: CLOSED,
});
