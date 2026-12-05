import { defineEntity, type InferEntity, p, primaryId } from '@buffcore/db';
import {
  FLOW_SOURCES,
  FLOW_STATES,
  RUN_STATES,
  STEP_KINDS,
  STEP_REASONS,
  STEP_RESULTS,
  SUBJECT_KINDS,
  TRIGGER_KINDS,
} from './flow-vocabulary.ts';
import type { KeptStep } from './playbook-vocabulary.ts';
import type { RunData } from './run-data.ts';
import type { StopRules } from './stop-rules.ts';

/** A flow: what the workspace does on its own, as an ordered list of steps, and what starts it. */
export const FlowEntity = defineEntity({
  name: 'FlowsFlow',
  tableName: 'flows_flow',
  properties: {
    id: primaryId(),
    accountId: p.uuid().index(),
    name: p.text(),
    /** What starts it: `manual` (a person or a package calls `flows.start`), an `event` by name, or a `time`. */
    trigger: p.enum(TRIGGER_KINDS).default('manual'),
    /** What that kind needs (the event's name; the time of day and which days): `trigger-contract.ts` says. */
    triggerSettings: p.json<Record<string, unknown>>(),
    state: p.enum(FLOW_STATES),
    source: p.enum(FLOW_SOURCES),
    /** The ready-made playbook it is a workspace's copy of (C-033), and the recipe as the owner kept it. */
    playbook: p.text().nullable(),
    playbookRecipe: p.json<KeptStep[]>().nullable(),
    createdAt: p.datetime(),
    /**
     * Its activation (C-135), kept from the last time it was turned on: its ID, who turned it on (a
     * member; none for one turned on before it was kept), when, and the action keys its steps may take
     * with the product's own authority. A run her product starts acts within it.
     */
    activationId: p.uuid().nullable(),
    activatedBy: p.uuid().nullable(),
    activatedAt: p.datetime().nullable(),
    allowedKeys: p.json<string[]>().nullable(),
    /** When its name, start or steps were last changed: after it was turned on, it asks to be turned on again. */
    editedAt: p.datetime().nullable(),
    /**
     * Its stop rules once she changed them (C-138): a reply, and her product's events. None until then,
     * which is what it starts with (`stop-rules.ts`). A change reaches its runs from their next step.
     */
    stops: p.json<StopRules>().nullable(),
  },
  uniques: [
    { name: 'flows_flow_account_id_playbook_unique', properties: ['accountId', 'playbook'] },
  ],
});

/** One step of a flow: its place in the list, its kind and the settings that kind reads. */
export const StepEntity = defineEntity({
  name: 'FlowsStep',
  tableName: 'flows_step',
  properties: {
    id: primaryId(),
    accountId: p.uuid().index(),
    flowId: p.uuid().index(),
    /** From 0, with no gaps. */
    position: p.integer(),
    kind: p.enum(STEP_KINDS),
    settings: p.json<Record<string, unknown>>(),
  },
  uniques: [{ name: 'flows_step_flow_id_position_unique', properties: ['flowId', 'position'] }],
});

/**
 * The run of a flow for one person or one event. `position` is the step it is at, `nextAt` is when a
 * waiting run resumes, and `waitEvent` is the event it waits for. `ref` is the caller's own name for
 * this run, so starting the same one twice gives the same run. `data` is typed small values the
 * starter gave (IDs and codes, never someone's words), or the facts her product's event carried
 * (C-135: `run-data.ts`).
 */
export const RunEntity = defineEntity({
  name: 'FlowsRun',
  tableName: 'flows_run',
  properties: {
    id: primaryId(),
    accountId: p.uuid().index(),
    flowId: p.uuid().index(),
    subjectKind: p.enum(SUBJECT_KINDS),
    subjectId: p.uuid().index(),
    state: p.enum(RUN_STATES),
    position: p.integer().default(0),
    ref: p.text().nullable(),
    data: p.json<RunData>(),
    startedAt: p.datetime(),
    nextAt: p.datetime().nullable(),
    waitEvent: p.text().nullable(),
    endedAt: p.datetime().nullable(),
  },
  uniques: [{ name: 'flows_run_flow_id_ref_unique', properties: ['flowId', 'ref'] }],
});

/**
 * What one step of a run did, kept once: the unique place (run, position) is what makes a step
 * idempotent, so a retry finds what was done and never does it twice.
 */
export const RunStepEntity = defineEntity({
  name: 'FlowsRunStep',
  tableName: 'flows_run_step',
  properties: {
    id: primaryId(),
    accountId: p.uuid().index(),
    runId: p.uuid().index(),
    position: p.integer(),
    kind: p.enum(STEP_KINDS),
    result: p.enum(STEP_RESULTS),
    reason: p.enum(STEP_REASONS),
    /** What fills the reason's sentence: data, never a sentence. */
    detail: p.json<Record<string, string>>(),
    /** The template and version a send went out from (C-069), so a template can say what it sent last. */
    templateId: p.uuid().index().nullable(),
    templateVersion: p.integer().nullable(),
    at: p.datetime(),
  },
  uniques: [{ name: 'flows_run_step_run_id_position_unique', properties: ['runId', 'position'] }],
});

export type Flow = InferEntity<typeof FlowEntity>;
export type FlowStep = InferEntity<typeof StepEntity>;
export type Run = InferEntity<typeof RunEntity>;
export type RunStep = InferEntity<typeof RunStepEntity>;
