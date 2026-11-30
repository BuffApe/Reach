/**
 * What the recipe screens (C-068) work out from a flow's steps, with no screen and no server in it:
 * the steps as the owner edits them (a list: move, remove, put back, add), what a step's settings
 * say in the fixed words, and how long a wait is. The app turns these into rows and words. A flow is
 * a list of steps, never a canvas, so every change here is a new list.
 */
import type { z } from 'zod';
import type { stepInput } from './flow-contract.ts';
import { RECIPE_WAITS, type RecipeWait, WAIT_IDS } from './recipe-vocabulary.ts';
import type { TriggerInput } from './trigger-settings.ts';

export type Step = z.infer<typeof stepInput>;
export type Trigger = TriggerInput;

/** The messages a send step may use, as `get_recipe_choices` answers them. */
export interface Message {
  id: string;
  subject: string;
  body: string;
}

/**
 * A flow's steps as the server answers them (a kind and its settings as stored) read as the typed
 * steps they were written as: every step was checked by `stepInput` when it was saved, so the
 * settings are the ones its kind reads.
 */
export const stepsOf = (rows: readonly { kind: string; settings: unknown }[]): Step[] =>
  rows.map(({ kind, settings }) => ({ kind, settings }) as Step);

/** The row for what starts the flow, and a step's row by its place in the list (`step-0`, `step-1`, ...). */
export const WHEN = 'when';
export const rowId = (index: number) => `step-${index}`;
export const rowIndex = (id: string): number => {
  const found = /^step-(\d+)$/.exec(id);
  return found ? Number(found[1]) : -1;
};

/** A wait of one of the fixed lengths, by its id (`2d`), or `undefined` for any other length. */
export function waitIdOf(step: Step): RecipeWait | undefined {
  if (step.kind !== 'wait' || !('minutes' in step.settings)) return undefined;
  const minutes = step.settings.minutes;
  return WAIT_IDS.find((id) => RECIPE_WAITS[id] === minutes);
}

/** A wait of one of the fixed lengths. */
export const waitOf = (id: RecipeWait): Step => ({
  kind: 'wait',
  settings: { minutes: RECIPE_WAITS[id] },
});

/** A length in the biggest whole unit it fills: `{ n: 2, unit: 'day' }`, for `Intl` to say in her language. */
export function durationOf(minutes: number): {
  n: number;
  unit: 'week' | 'day' | 'hour' | 'minute';
} {
  for (const [unit, size] of [
    ['week', 10_080],
    ['day', 1_440],
    ['hour', 60],
  ] as const) {
    if (minutes % size === 0) return { n: minutes / size, unit };
  }
  return { n: minutes, unit: 'minute' };
}

/** Which of the fixed messages a send step carries, if it carries one as it is. */
export function messageIdOf(step: Step, messages: readonly Message[]): string | undefined {
  if (step.kind !== 'send') return undefined;
  const { subject, body } = step.settings;
  return messages.find((message) => message.subject === subject && message.body === body)?.id;
}

/** The same send step with another of the fixed messages, keeping its channel and topic. */
export function withMessage(step: Step, message: Message): Step {
  if (step.kind !== 'send') return step;
  return { ...step, settings: { ...step.settings, subject: message.subject, body: message.body } };
}

/** What a flow starts from, as the one choice the screen offers: by hand, or one of the events. */
export const startOf = (trigger: Trigger): string =>
  trigger.kind === 'event' ? trigger.event : trigger.kind;

/** The trigger for that choice. A time is not offered here: it is kept as it is unless she picks another. */
export const triggerFor = (choice: string): Trigger =>
  choice === 'manual' ? { kind: 'manual' } : { kind: 'event', event: choice };

/** Whether two flows start from the same thing, so both being on would do the same job twice. */
export const sameStart = (a: Trigger, b: Trigger): boolean =>
  a.kind === b.kind && (a.kind !== 'event' || (b.kind === 'event' && a.event === b.event));

/** One step moved a place up (-1) or down (1); the list as it was when it cannot move. */
export function moved(steps: readonly Step[], index: number, delta: -1 | 1): Step[] {
  const other = index + delta;
  const a = steps[index];
  const b = steps[other];
  if (!a || !b) return [...steps];
  const next = [...steps];
  next[index] = b;
  next[other] = a;
  return next;
}

/** The list without one step. A flow keeps at least one step, so the last one stays. */
export const without = (steps: readonly Step[], index: number): Step[] =>
  steps.length > 1 ? steps.filter((_, at) => at !== index) : [...steps];

/** The list with a step put back where it was (Undo). */
export const restored = (steps: readonly Step[], index: number, step: Step): Step[] => [
  ...steps.slice(0, index),
  step,
  ...steps.slice(index),
];
