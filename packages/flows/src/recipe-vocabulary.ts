/**
 * The fixed choices a recipe is made from (C-068). A sentence is turned into a recipe by picking only
 * from these: what starts it (an event of the owner's product, or no one but a person or a package),
 * and the steps (wait, send one of the messages, tag, tell the team). Nothing the AI says is ever a
 * message, an address or a rule: it points at a choice, and the code writes the step.
 */

/** The events of the owner's product a recipe may start from. */
export const RECIPE_EVENTS = ['signed_up', 'trial_ended', 'order_paid'] as const;
export type RecipeEvent = (typeof RECIPE_EVENTS)[number];

/** The messages a send step may start from: each has a subject and a few plain sentences. */
export const RECIPE_MESSAGES = ['welcome', 'trial_ended', 'trial_followup', 'thanks'] as const;
export type RecipeMessage = (typeof RECIPE_MESSAGES)[number];

/** How long a wait may be, and how many minutes each is. */
export const RECIPE_WAITS = { '1d': 1440, '2d': 2880, '3d': 4320, '1w': 10080 } as const;
export type RecipeWait = keyof typeof RECIPE_WAITS;
export const WAIT_IDS = Object.keys(RECIPE_WAITS) as RecipeWait[];

/** The starting points a new flow can be made from, without a sentence. */
export const STARTERS = ['welcome', 'trial', 'thanks'] as const;
export type Starter = (typeof STARTERS)[number];

/** The kinds of step a sentence can ask for; the value after each is one of the choices above. */
export const SENTENCE_STEPS = ['wait', 'send', 'tag', 'alert'] as const;
export type SentenceStep = (typeof SENTENCE_STEPS)[number];

/** The most steps a recipe from a sentence has: it is a short recipe. */
export const MAX_SENTENCE_STEPS = 8;
export const MAX_SENTENCE = 500;
export const MAX_TAG = 40;
