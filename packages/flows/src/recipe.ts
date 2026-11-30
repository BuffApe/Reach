import { AiInputRejected, AiUnavailable, run } from '@buffcore/modules/ai';
import type { Ctx } from '@buffcore/server';
import type { z } from 'zod';
import type { stepInput } from './flow-contract.ts';
import { NOT_UNDERSTOOD, type RecipeReading, validValue } from './recipe-purpose.ts';
import {
  MAX_SENTENCE_STEPS,
  RECIPE_EVENTS,
  RECIPE_MESSAGES,
  RECIPE_WAITS,
  type RecipeEvent,
  type RecipeMessage,
  type RecipeWait,
  STARTERS,
  type Starter,
} from './recipe-vocabulary.ts';
import type { TriggerInput } from './trigger-settings.ts';

type T = Ctx['t'];
type Step = z.infer<typeof stepInput>;

/** A flow before it is made: its name, what starts it and its steps. Nothing is kept until it is confirmed. */
export interface Recipe {
  name: string;
  trigger: TriggerInput;
  steps: Step[];
}

type Pick = RecipeReading['steps'][number];

/** The steps each starting point is made of, in the same fixed words a sentence is read into. */
const STARTER_RECIPES: Record<Starter, { event: RecipeEvent; steps: Pick[] }> = {
  welcome: {
    event: 'signed_up',
    steps: [
      { kind: 'send', value: 'welcome' },
      { kind: 'alert', value: '' },
    ],
  },
  trial: {
    event: 'trial_ended',
    steps: [
      { kind: 'wait', value: '2d' },
      { kind: 'send', value: 'trial_ended' },
      { kind: 'wait', value: '3d' },
      { kind: 'send', value: 'trial_followup' },
      { kind: 'alert', value: '' },
    ],
  },
  thanks: { event: 'order_paid', steps: [{ kind: 'send', value: 'thanks' }] },
};

/** A message's subject and body, in the language of the call. */
export const messageOf = (t: T, key: RecipeMessage) => ({
  subject: t(`flows.recipe.message.${key}.subject`),
  body: t(`flows.recipe.message.${key}.body`),
});

/** One step, written from a choice: the code writes the settings, never the AI. */
function stepOf(t: T, pick: Pick): Step {
  if (pick.kind === 'wait') {
    return { kind: 'wait', settings: { minutes: RECIPE_WAITS[pick.value as RecipeWait] } };
  }
  if (pick.kind === 'send') {
    return {
      kind: 'send',
      settings: {
        channel: 'email',
        topic: 'updates',
        transactional: false,
        ...messageOf(t, pick.value as RecipeMessage),
      },
    };
  }
  if (pick.kind === 'tag')
    return { kind: 'tag', settings: { tag: pick.value.trim().toLowerCase() } };
  return { kind: 'alert', settings: { text: t('flows.recipe.alertText') } };
}

const triggerOf = (event: RecipeEvent | 'none'): TriggerInput =>
  event === 'none' ? { kind: 'manual' } : { kind: 'event', event };

/** A recipe from picks: what starts it, then the steps in order. */
const build = (t: T, name: string, event: RecipeEvent | 'none', picks: Pick[]): Recipe => ({
  name,
  trigger: triggerOf(event),
  steps: picks.map((pick) => stepOf(t, pick)),
});

/** A starting point, made without the AI. */
export const starterRecipe = (t: T, id: Starter): Recipe =>
  build(
    t,
    t(`flows.recipe.starter.${id}.name`),
    STARTER_RECIPES[id].event,
    STARTER_RECIPES[id].steps,
  );

/** The starting points and the messages a send step offers, in the language of the call. */
export const recipeChoices = (t: T) => ({
  starters: STARTERS.map((id) => ({
    id,
    name: t(`flows.recipe.starter.${id}.name`),
    preview: t(`flows.recipe.starter.${id}.preview`),
  })),
  messages: RECIPE_MESSAGES.map((id) => ({ id, ...messageOf(t, id) })),
  events: RECIPE_EVENTS.map((id) => ({ id, name: t(`flows.recipe.event.${id}`) })),
});

/** What the AI read, if it is a recipe the code accepts: every value one of its choices, and not too long. */
function accepted(read: RecipeReading): boolean {
  return (
    read.understood &&
    read.steps.length > 0 &&
    read.steps.length <= MAX_SENTENCE_STEPS &&
    read.steps.every((step) => validValue(step.kind, step.value))
  );
}

/**
 * The owner's sentence as a recipe, or `null` when the AI is off, refuses it (an email address or a
 * phone number in it), does not understand it or answers with a value outside the fixed lists: then
 * the owner is asked to choose a starting point, and nothing is made.
 */
export async function recipeFromSentence(ctx: Ctx, sentence: string): Promise<Recipe | null> {
  try {
    const { output, fallbackUsed } = await run<RecipeReading>(ctx, {
      purpose: 'flows.sentence_to_recipe',
      input: { sentence },
    });
    if (fallbackUsed || output === NOT_UNDERSTOOD || !accepted(output)) return null;
    return build(ctx.t, ctx.t(`flows.recipe.name.${output.event}`), output.event, output.steps);
  } catch (error) {
    if (error instanceof AiInputRejected || error instanceof AiUnavailable) return null;
    throw error;
  }
}
