import type { Ctx, useAction } from '@buffcore/server';
import type { FlowStep, Run } from './flow-entity.ts';
import { act } from './flow-system.ts';
import type { StepReason } from './flow-vocabulary.ts';

/**
 * What a step decided. `next` goes on to the step after it (done, or skipped with its reason); `end`
 * ends the run; `wait` parks it until a time or an event (it is asked again, or for a wait step it is
 * done, when it wakes); `hold` stops it for a person to fix, with why.
 */
export type Outcome =
  | {
      do: 'next';
      result: 'done' | 'skipped';
      reason: StepReason;
      detail?: Record<string, string>;
      /** The template and version a send went out from, kept with the step so a template can say what it last sent. */
      template?: { id: string; version: number };
    }
  | { do: 'end'; reason: StepReason; detail?: Record<string, string> }
  | { do: 'wait'; until?: Date; event?: string; why?: string }
  | { do: 'hold'; reason: StepReason; detail?: Record<string, string> };

/** What a step kind gets: the run, its step, the account it is in and the moment it runs. */
export interface StepContext {
  ctx: Ctx;
  accountId: string;
  run: Run;
  step: FlowStep;
  now: Date;
  steps?: readonly FlowStep[];
}

/** A step kind: one function from a step to what it decided. C-067 adds kinds here. */
export type StepKind = (given: StepContext) => Promise<Outcome>;

/** Another package's answer, or the name of the package that is not there (or would not answer). */
export type Wanted<T> = { done: T } | { missing: string };

/**
 * Ask another package by key. Each is optional: when it is not installed, does not offer the action,
 * waits for approval, or (in a run her product started, C-135) is not what the flow was turned on
 * with, the answer is `missing` with its package's name, and the step says so and is skipped.
 */
export async function want<T>(
  ctx: Ctx,
  key: string,
  input: Parameters<typeof useAction>[2],
): Promise<Wanted<T>> {
  const used = await act(ctx, key, input);
  return 'done' in used ? { done: used.done as T } : { missing: key.split('.')[0] as string };
}

/** A step that needs a package that is not there: skipped, and the run says which. */
export const skippedFor = (needs: string): Outcome => ({
  do: 'next',
  result: 'skipped',
  reason: 'missing',
  detail: { needs },
});
