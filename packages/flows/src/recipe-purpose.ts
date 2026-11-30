import type { PurposeDef } from '@buffcore/server';
import { z } from 'zod';
import {
  MAX_SENTENCE_STEPS,
  MAX_TAG,
  RECIPE_EVENTS,
  RECIPE_MESSAGES,
  SENTENCE_STEPS,
  WAIT_IDS,
} from './recipe-vocabulary.ts';

/**
 * What the AI reads out of a sentence: what starts it (one of the events, or `none`) and the steps,
 * each a kind with one value picked from the fixed choices (a wait's length, a message's name, a
 * tag) and no more. It is flat on purpose: a model fills it in reliably, and the check below says
 * what a value must be for its kind.
 */
export const recipeReading = z.object({
  understood: z.boolean(),
  event: z.enum([...RECIPE_EVENTS, 'none']),
  steps: z.array(z.object({ kind: z.enum(SENTENCE_STEPS), value: z.string() })),
});
export type RecipeReading = z.infer<typeof recipeReading>;

/** What the read answers when AI can't, or the sentence is not a recipe: nothing, so the owner chooses. */
export const NOT_UNDERSTOOD: RecipeReading = { understood: false, event: 'none', steps: [] };

/** Whether a step's value is one of its kind's choices. */
export function validValue(kind: RecipeReading['steps'][number]['kind'], value: string): boolean {
  if (kind === 'wait') return (WAIT_IDS as string[]).includes(value);
  if (kind === 'send') return (RECIPE_MESSAGES as readonly string[]).includes(value);
  if (kind === 'tag') return value.trim().length > 0 && value.length <= MAX_TAG;
  return true;
}

/**
 * "Sentence to recipe": the owner's one sentence in; a trigger and steps out, chosen only from the
 * fixed lists. It writes no message and no address. The fallback (and an answer that is not a
 * recipe) is "not understood", so the owner is asked to choose a starting point, and nothing is
 * made. The route shows the recipe back; nothing runs until the owner confirms and turns it on.
 */
export const sentenceToRecipe: PurposeDef = {
  key: 'flows.sentence_to_recipe',
  class: 'flows',
  kind: 'call',
  description:
    "Turn the owner's one sentence about something to do on its own into a short recipe: when it starts and the steps, chosen only from fixed lists.",
  instructions: {
    v1: [
      'You turn one sentence from a small business owner into a short recipe: when it starts, then steps.',
      'You may only choose from these lists. Never write a message, an address, a price or anything else.',
      `event: what starts it, one of ${RECIPE_EVENTS.join(', ')}, or none when the sentence names none of them.`,
      "signed_up: someone joins. trial_ended: someone's trial ends without paying. order_paid: someone pays.",
      'steps, in order, each with a kind and a value:',
      `- wait: value is one of ${WAIT_IDS.join(', ')} (1d is one day, 1w is one week).`,
      `- send: send an email; value is one of ${RECIPE_MESSAGES.join(', ')}. Use trial_ended for the first email after a trial ends and trial_followup for a second.`,
      `- tag: put a tag on the person; value is the tag, one or two plain lower-case words, at most ${MAX_TAG} characters.`,
      '- alert: tell the owner or the team; value is an empty string.',
      `At most ${MAX_SENTENCE_STEPS} steps. If the sentence asks for something the lists cannot do, or is not about something to do on its own, answer understood false, event none and no steps.`,
      'Otherwise answer understood true.',
    ].join('\n'),
  },
  prompt: (input) => `Sentence:\n\n${(input as { sentence: string }).sentence}`,
  output: recipeReading,
  check: (output) => {
    const { understood, steps } = output as RecipeReading;
    if (!understood) return undefined;
    if (steps.length === 0) return 'A recipe with no steps.';
    if (steps.length > MAX_SENTENCE_STEPS) return 'Too many steps.';
    const bad = steps.find((step) => !validValue(step.kind, step.value));
    return bad ? `A ${bad.kind} step with a value that is not one of its choices.` : undefined;
  },
  fallback: () => NOT_UNDERSTOOD,
};
