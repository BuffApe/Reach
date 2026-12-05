import { route, zId } from '@buffcore/contracts';
import { z } from 'zod';
import {
  EVENT_NAME,
  FLOW_SOURCES,
  FLOW_STATES,
  MAX_DATA,
  MAX_STEPS,
  PERSON_FIELDS,
  RUN_STATES,
  STEP_KINDS,
  STEP_REASONS,
  STEP_RESULTS,
  SUBJECT_KINDS,
} from './flow-vocabulary.ts';
import { MAX_STOP_EVENTS } from './stop-rules.ts';
import { triggerInput } from './trigger-settings.ts';
import { CHANNELS, CONTENT_TYPES } from './vocabulary.ts';

/** Who may start flows: the packages that trigger them, as the signed-in member; never a machine or the AI. */
const CLOSED =
  'Flows start from the packages that trigger them and are changed by the owner in the app; machines and the AI do not start them';

const eventName = z.string().trim().min(1).max(100);
const subject = z.object({ kind: z.enum(SUBJECT_KINDS), id: zId });

/**
 * Wait until a time, for a while, until something happens (with a time it gives up at, if it has one), or
 * (C-138) until the next HH:MM on the person's own clock, on a weekday only when it says so.
 */
export const waitSettings = z.union([
  z.object({ minutes: z.number().int().min(1).max(525_600) }),
  z.object({ until: z.iso.datetime() }),
  z.object({ event: eventName, withinMinutes: z.number().int().min(1).max(525_600).optional() }),
  z.object({
    at: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
    weekdays: z.boolean().default(false),
  }),
]);

/**
 * A rule, for now: a value the starter gave, a tag the person has, the last email unopened, or (C-138)
 * whether they did what the wait before it waited for; either way, go on or end the run.
 */
export const decideSettings = z.object({
  when: z.union([
    z.object({ data: z.string().trim().min(1).max(100), equals: z.string().max(200) }),
    z.object({ unopened: z.literal(true) }),
    z.object({ tag: z.string().trim().min(1).max(100) }),
    z.object({ waited: z.literal(true) }),
  ]),
  ifMatch: z.enum(['go', 'end']).default('go'),
  otherwise: z.enum(['go', 'end']).default('go'),
});

/**
 * What a send step says; its message passes the gate before anything leaves. It goes from the line
 * she chose in its Sent from (C-144), else the line its template names, else the workspace's own line
 * for the channel, found when it sends. A line she chooses must be one of the workspace's own when the
 * flow is kept, so a flow never holds an ID from anywhere else.
 */
export const sendSettings = z
  .object({
    channel: z.enum(CHANNELS),
    /** The address it goes from (C-144): one of the workspace's own lines; none, its template's or the default. */
    line: zId.optional(),
    topic: z.string().trim().min(1).max(64).optional(),
    transactional: z.boolean().default(false),
    contentType: z.enum(CONTENT_TYPES).optional(),
    subject: z.string().trim().max(300).default(''),
    /** The words, when the step has its own (the recipe's fixed messages); a step that names a template has none. */
    body: z.string().min(1).max(100_000).optional(),
    /** A template (C-069) and, when the step is to keep to one, the version of it; else the one the owner has chosen. */
    template: zId.optional(),
    templateVersion: z.number().int().positive().optional(),
    unsubscribeLink: z.string().trim().max(2000).optional(),
  })
  .refine((set) => set.body !== undefined || set.template !== undefined)
  .refine((set) => set.templateVersion === undefined || set.template !== undefined);

/** Put a tag on the person (as `contacts` writes tags: lower case). */
export const tagSettings = z.object({ tag: z.string().trim().toLowerCase().min(1).max(40) });

const isZone = (name: string) => {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: name });
    return true;
  } catch {
    return false;
  }
};

/** Change one detail of the person: their name, or their time zone (which must be one, so the step never fails later). */
export const updateSettings = z
  .object({
    field: z.enum(PERSON_FIELDS),
    value: z.string().trim().min(1).max(200),
  })
  .refine((set) => set.field !== 'zone' || isZone(set.value));

/** Tell the team: a few words of the owner's own, never someone else's. */
export const alertSettings = z.object({ text: z.string().trim().min(1).max(300) });

/** One step as a person or a package writes it: its kind picks the settings it reads. */
export const stepInput = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('wait'), settings: waitSettings }),
  z.object({ kind: z.literal('decide'), settings: decideSettings }),
  z.object({ kind: z.literal('send'), settings: sendSettings }),
  z.object({ kind: z.literal('tag'), settings: tagSettings }),
  z.object({ kind: z.literal('update'), settings: updateSettings }),
  z.object({ kind: z.literal('alert'), settings: alertSettings }),
]);

/** When a flow stops for someone (C-138): they reply, or her product says they did one of these. */
export const stopRules = z.object({
  reply: z.boolean(),
  /** Each event once: the same one twice is kept once (`keptStops`). */
  events: z.array(z.string().regex(EVENT_NAME)).max(MAX_STOP_EVENTS),
});

export const flowRow = z.object({
  id: zId,
  name: z.string(),
  /** Its stop rules: hers, or what it starts with. They unsubscribe always stops it, so it isn't here. */
  stops: stopRules,
  /** What starts it: manual, an event by name, or a time (`trigger-settings.ts`). */
  trigger: triggerInput,
  state: z.enum(FLOW_STATES),
  source: z.enum(FLOW_SOURCES),
  managed: z.enum(['welcome', 'trial-ending', 'onboarding']).optional(),
  steps: z.array(
    z.object({
      position: z.number().int().nonnegative(),
      kind: z.enum(STEP_KINDS),
      settings: z.record(z.string(), z.unknown()),
    }),
  ),
  /**
   * Its activation (C-135): when it was last turned on and who did it (none when nobody was kept), and
   * whether it was changed since, so it asks to be turned on again. None before it was first turned on.
   */
  activation: z
    .object({
      at: z.iso.datetime(),
      by: zId.nullable(),
      changedSince: z.boolean(),
    })
    .nullable(),
});

export const createFlow = route({
  method: 'POST',
  path: '/v1/ext/flows/flows',
  body: z.object({
    name: z.string().trim().min(1).max(200),
    steps: z.array(stepInput).min(1).max(MAX_STEPS),
    /** What starts it; a person or a package starting it (`manual`) unless said. */
    trigger: triggerInput.default({ kind: 'manual' }),
    /** Its stop rules, when she set them before it was made; else a reply stops it. */
    stops: stopRules.optional(),
  }),
  response: z.object({ flow: flowRow }),
  name: 'create_flow',
  action: { risk: 'low' },
  description:
    'Make a flow: a name, an ordered list of steps (wait, decide, send, tag, update, alert), run one after another and never a graph, what starts it (a person or a package, an event by name, or a time; manual unless said), and when it stops for someone (a reply unless said, and any of her product’s events). It starts as a draft and does nothing until it is turned on. Answers the flow with its steps in order.',
  closedBecause: CLOSED,
});

export const setFlowState = route({
  method: 'PUT',
  path: '/v1/ext/flows/flows/:id/state',
  params: z.object({ id: zId }),
  body: z.object({ state: z.enum(FLOW_STATES) }),
  response: z.object({ flow: flowRow }),
  name: 'set_flow_state',
  action: { risk: 'low' },
  description:
    'Turn a flow on, pause it or put it back to a draft. Only a flow that is on can be started; runs already going keep going. Answers 404 for a flow that is not this workspace’s.',
  closedBecause: CLOSED,
});

const runStepRow = z.object({
  position: z.number().int().nonnegative(),
  kind: z.enum(STEP_KINDS),
  result: z.enum(STEP_RESULTS),
  reason: z.enum(STEP_REASONS),
  /** The reason as a sentence, in the language of the call. */
  text: z.string(),
  at: z.iso.datetime(),
});

export const runRow = z.object({
  id: zId,
  flow: zId,
  subject,
  state: z.enum(RUN_STATES),
  /** The step it is at, from 0. */
  position: z.number().int().nonnegative(),
  startedAt: z.iso.datetime(),
  /** When a waiting run resumes, if it waits for a time. */
  nextAt: z.iso.datetime().nullable(),
  /** The event a waiting run waits for, if it waits for one. */
  waitEvent: z.string().nullable(),
  endedAt: z.iso.datetime().nullable(),
  /** What each step did so far, in order, with why. */
  steps: z.array(runStepRow),
});

export const start = route({
  method: 'POST',
  path: '/v1/ext/flows/start',
  body: z.object({
    flow: zId,
    subject,
    /** The caller's own name for this run: starting the same one again answers the run already there. */
    ref: z.string().trim().min(1).max(200).optional(),
    /** Small values the steps may read (IDs and codes, never someone's words). */
    data: z
      .record(z.string().max(100), z.string().max(200))
      .default({})
      .refine((data) => Object.keys(data).length <= MAX_DATA),
  }),
  response: z.object({ run: runRow, created: z.boolean() }),
  name: 'start',
  action: { risk: 'low' },
  description:
    'Start a flow that is on for one person or one event. The steps run on the worker, one after another: a step can wait for a time or an event, and every send passes the gate first. Give a ref to make starting safe to repeat. Answers the run, and whether it is new. Answers 409 for a flow that is not on and 404 for one that is not this workspace’s.',
  closedBecause: CLOSED,
});

export const signal = route({
  method: 'POST',
  path: '/v1/ext/flows/signal',
  body: z.object({ subject, event: eventName }),
  response: z.object({ woke: z.number().int().nonnegative() }),
  name: 'signal',
  action: { risk: 'low' },
  description:
    'Tell flows that an event happened to a person or an event subject: every run waiting for that event for that subject goes on. Answers how many it woke, none when nothing waits.',
  closedBecause: CLOSED,
});

export const getRun = route({
  method: 'GET',
  path: '/v1/ext/flows/runs/:id',
  params: z.object({ id: zId }),
  response: z.object({ run: runRow }),
  name: 'get_run',
  description:
    'Read one run of a flow: where it is, when it resumes if it waits, and what each step did with the reason in plain words, including a step skipped because a package it needs is not there. Answers 404 for a run that is not this workspace’s.',
  mcp: true,
});
