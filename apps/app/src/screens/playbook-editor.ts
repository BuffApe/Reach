/**
 * How she changes a playbook's recipe before it is on (C-033): pick who gets the email, move a step, remove
 * one, add "Tell me", or reword a step and read its email whole. Plain functions on the list of steps, so the
 * screen and its tests share them. What starts it stays first and can neither move nor go; what she keeps is
 * exactly what turning it on sends, so what runs is what she saw.
 */
import type { RecipeStep } from '../../../../design/components/Recipe.tsx';

/** A decide step's choice. */
export const choose = (steps: readonly RecipeStep[], id: string, option: string): RecipeStep[] =>
  steps.map((one) => (one.id === id ? { ...one, chosen: option } : one));

/** A step past its neighbour, never past what starts the recipe. */
export function move(steps: readonly RecipeStep[], id: string, delta: -1 | 1): RecipeStep[] {
  const at = steps.findIndex((one) => one.id === id);
  const a = steps[at];
  const b = steps[at + delta];
  if (!a || !b || a.kind === 'when' || b.kind === 'when') return [...steps];
  const next = [...steps];
  next[at] = b;
  next[at + delta] = a;
  return next;
}

/** The recipe without a step; what starts it stays. */
export const remove = (steps: readonly RecipeStep[], id: string): RecipeStep[] =>
  steps.filter((one) => one.id !== id || one.kind === 'when');

/** A removed step put back where it was, by the toast's Undo (SEND-04). */
export const restore = (
  steps: readonly RecipeStep[],
  step: RecipeStep,
  at: number,
): RecipeStep[] => [...steps.slice(0, at), step, ...steps.slice(at)];

/** A step added at the end: "Tell me", the one she can add, under an id no step has. */
export function add(steps: readonly RecipeStep[], step: Omit<RecipeStep, 'id'>): RecipeStep[] {
  let n = steps.length + 1;
  while (steps.some((one) => one.id === `step-${n}`)) n += 1;
  return [...steps, { ...step, id: `step-${n}` }];
}

/** A step's words, and a send step's whole email, as she saved them in its sheet. */
export const reword = (
  steps: readonly RecipeStep[],
  id: string,
  words: { title: string; body: string },
): RecipeStep[] =>
  steps.map((one) =>
    one.id === id
      ? { ...one, title: words.title, ...(one.body === undefined ? {} : { body: words.body }) }
      : one,
  );

/** What turning it on sends: every step she kept, in her order, with her words and her pick. */
export const kept = (steps: readonly RecipeStep[]) =>
  steps.map((one) => ({
    id: one.id,
    title: one.title,
    ...(one.body === undefined ? {} : { body: one.body }),
    ...(one.chosen === undefined ? {} : { chosen: one.chosen }),
  }));
