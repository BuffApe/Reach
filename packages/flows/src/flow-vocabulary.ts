/** The flow engine's words (C-065): what a flow is, what a run is, and what each step said. */

/** A flow is off (draft), on, or paused: only a flow that is on can be started. */
export const FLOW_STATES = ['draft', 'on', 'paused'] as const;
export type FlowState = (typeof FLOW_STATES)[number];

/**
 * What starts a flow (C-066): a person or a package starting it (`manual`: `flows.start`), an event from the
 * business's product (`event`, by name), or a time (`time`: once, every week, or a day counted from a date,
 * on the wall clock of the person it is about). Message arrives (C-019) and stage changes (C-083) are added
 * with their own changes.
 */
export const TRIGGER_KINDS = ['manual', 'event', 'time'] as const;
export type TriggerKind = (typeof TRIGGER_KINDS)[number];

/** The days of the week, Monday first, as a flow that starts every week names them. */
export const WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;

/** An event's name as the business's product writes it: the same rule `contacts` holds its events to. */
export const EVENT_NAME = /^[a-z][a-z0-9_]{0,59}$/;

/**
 * Who made the flow. Templates and playbooks come with their own changes (C-069); an `update` is the flow
 * a broadcast is (C-013), kept with the update and not listed among her flows.
 */
export const FLOW_SOURCES = ['owner', 'template', 'playbook', 'update'] as const;

/**
 * The step kinds the engine has: wait, decide, send (C-065) and tag, update and alert (C-067). Reply and
 * assign come with the inbox (C-019), push and in-app messages with theirs (C-085, C-086). A flow is an
 * ordered list of these, never a graph.
 */
export const STEP_KINDS = ['wait', 'decide', 'send', 'tag', 'update', 'alert'] as const;

/** The details of a person a flow may change: their name and their time zone (their stage comes with C-058). */
export const PERSON_FIELDS = ['name', 'zone'] as const;
export type PersonField = (typeof PERSON_FIELDS)[number];
export type StepKind = (typeof STEP_KINDS)[number];

/** What a run is about: a person, or an event that happened. */
export const SUBJECT_KINDS = ['contact', 'event'] as const;
export type SubjectKind = (typeof SUBJECT_KINDS)[number];

/**
 * Where a run is: going (a worker job is queued for it), waiting (for a time or an event), held (the gate
 * held a send and a person must fix it), done (every step ran) or ended (a decide step ended it).
 */
export const RUN_STATES = ['running', 'waiting', 'held', 'done', 'ended'] as const;
export type RunState = (typeof RUN_STATES)[number];

/** What one step did: it ran, it was skipped (and the reason says why), it ended the run, or it held it. */
export const STEP_RESULTS = ['done', 'skipped', 'ended', 'held'] as const;
export type StepResult = (typeof STEP_RESULTS)[number];

/**
 * Why a step did what it did, as a code with the few words that fill its sentence. `missing` is a step
 * that needs a package that is not there (detail `needs`); `noAccess` is a step that must ask another
 * package in a run that no one is signed in for (one an event started); the gate's own reason rides in a
 * gate reason's detail (`why`). `alerted` is the team told through `conversations`; `alertNoted` is the plain
 * note the run keeps when `conversations` cannot tell them yet (detail `text`). `variableEmpty` is a send
 * held because a variable of its template has no value (detail `name`); `noTemplate` is a send step whose
 * template, or the version it asked for, is not there (C-069). `undone` is an update's send that was stopped
 * (she undid it, or sent it again, so this run's round is over); `gaveUp` is one whose provider stayed down for
 * a day (C-015); `suppressed` is a marketing email not sent to an address that bounced or marked an email as
 * spam (C-016). `stopReply` and `stopEvent` are a flow's stop rules ending a run before its step (C-138): the
 * person replied to an email it sent, or her product said they did one of its events (detail `event`).
 * `refused` is a send `channels` refused for good (403), so the run goes on without it: detail `refusal`
 * is `ownAddress` when the line is someone's own address and the sender has no yes from its owner (a
 * run her product started sends as the system, which never has one), else `other`.
 */
export const STEP_REASONS = [
  'waitedTime',
  'waitedEvent',
  'waitTimedOut',
  'decideGo',
  'decideEnd',
  'missing',
  'noPerson',
  'noAddress',
  'noLine',
  'gateSkipped',
  'gateHeld',
  'sent',
  'noAccess',
  'tagged',
  'updated',
  'alerted',
  'alertNoted',
  'variableEmpty',
  'noTemplate',
  'undone',
  'gaveUp',
  'suppressed',
  'stopReply',
  'stopEvent',
  'refused',
] as const;

/** Why `channels` refused a send: someone's own address with no yes from its owner, or anything else. */
export type Refusal = 'ownAddress' | 'other';
export type StepReason = (typeof STEP_REASONS)[number];

/** The job that runs a flow's steps on the worker: one for a run's next step, queued again when it waits. */
export const RUN_JOB = 'flows.run';

/** The most steps in one flow and the most data one run carries, so a run stays small. */
export const MAX_STEPS = 50;
export const MAX_DATA = 20;

export const runReasonKey = (reason: StepReason) => `flows.run.reason.${reason}`;
